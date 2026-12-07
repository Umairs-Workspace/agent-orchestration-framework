import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { itemBoardKey, localBoardItems } from "./board-links.mjs";
import { desiredBoardValues, reconcileBoardItem } from "./board-publication.mjs";
import { conflictError } from "./board-conflicts.mjs";

function promotedSlug(item, input) {
  const named = String(input.slug ?? "");
  return named !== "" && [item.slug, item.ref, `${item.backlog ?? ""}/${item.slug}`].includes(named);
}

// Promotion moves a backlog item into the stream. Its `--at` shift reaches the board through
// placement's own reindex below, which takes the journal's claim itself, so the claim is held only
// around the stop check before the move and the promoted item's own update after it (219/ADR-005).
async function promoteOnBoard(context, request, runtime) {
  const { workspace, file, board, links } = context;
  const input = request.input ?? {};
  await links.claim(async state => {
    const linked = await localBoardItems(workspace.workDir, await file.snapshot(), state.links);
    for (const [key, item] of linked) {
      const entry = state.links[key];
      // A named promotion checks its own item; `--next-item` cannot know which it will take.
      if (item.number != null || entry.conflict == null || (!input.nextItem && !promotedSlug(item, input))) continue;
      throw conflictError(entry);
    }
  });
  const result = await file.mutate(request, runtime);
  const home = result?.created?.dir;
  const key = home == null ? null : await itemBoardKey(workspace.workDir, path.relative(workspace.workDir, home).replaceAll("\\", "/"));
  if (key == null) return result;
  return links.claim(async (state, save) => {
    const entry = state.links[key];
    if (entry?.id == null) return result;
    const after = await file.snapshot();
    const item = (await localBoardItems(workspace.workDir, after, state.links)).get(key);
    Object.assign(entry, { ref: item.ref, documentHome: item.documentHome });
    await save();
    const desired = await desiredBoardValues(item, after, state.links, { dependencies: "omit", leftOff: entry.leftOff });
    const outcome = await reconcileBoardItem(board, entry, desired, save);
    if (outcome.outcome === "verified") return result;
    const error = commandError(`${item.ref} was promoted locally; its board update needs recovery.`, "work-board-placement-pending", 409);
    error.detail = { ...result, pending: [outcome] };
    throw error;
  });
}

export async function applyBoardPlacement(context, request, runtime) {
  const { workspace, file, board, links } = context;
  if (request.operation === "archive" || request.operation === "archive-move") {
    // A board that holds the documents archives by pushing them, checking they read back, moving the
    // folder and deleting them from it (219/ADR-007, story 08). Any other board still refuses.
    if (board.documents !== "board") throw commandError("Archive is available only in local file mode.", "work-board-archive-local-only", 400);
    if (request.operation === "archive-move" && request.stage === "apply") {
      const { archiveBoardDocuments } = await import("./board-documents.mjs");
      return archiveBoardDocuments(context, { names: request.input?.names ?? [] }, () => file.mutate(request, runtime));
    }
    return file.mutate(request, runtime);
  }
  if (request.operation === "promote" && request.input?.showCandidates !== true) return promoteOnBoard(context, request, runtime);
  if (request.stage === "plan" && request.operation === "renumber") {
    return file.mutate({ ...request, input: { ...request.input, allowReparent: true } }, runtime);
  }
  if (request.stage !== "apply" || !["reindex", "renumber"].includes(request.operation)) {
    return file.mutate(request, runtime);
  }
  return links.claim(async (state, save) => {
    const before = await file.snapshot();
    const linkedBefore = await localBoardItems(workspace.workDir, before, state.links);
    const unsettled = [];
    for (const [key, item] of linkedBefore) {
      const entry = state.links[key];
      if (entry.conflict != null) throw conflictError(entry);
      if (entry.id != null && entry.pending) unsettled.push(item.ref);
    }
    if (unsettled.length) {
      throw commandError(`Board changes are pending for ${unsettled.join(", ")}. Recover them before moving work.`, "work-board-placement-pending", 409);
    }
    const result = await file.mutate(request, runtime);
    const after = await file.snapshot();
    const local = await localBoardItems(workspace.workDir, after, state.links);
    // Publish every changed address before resolving any dependency to a board
    // ID, so a reindex that moves both ends of a link uses the final refs.
    for (const [key, item] of local) {
      Object.assign(state.links[key], { ref: item.ref, documentHome: item.documentHome });
    }
    if (local.size > 0) await save();
    const pending = [];
    for (const [key, item] of local) {
      const entry = state.links[key];
      if (entry.id == null) continue;
      const desired = await desiredBoardValues(item, after, state.links, { dependencies: "omit", leftOff: entry.leftOff });
      const outcome = await reconcileBoardItem(board, entry, desired, save);
      if (outcome.outcome !== "verified") pending.push(outcome);
    }
    if (pending.length) {
      const error = commandError("Local placement moved; some board changes need recovery.", "work-board-placement-pending", 409);
      error.detail = { ...result, pending };
      throw error;
    }
    return result;
  });
}
