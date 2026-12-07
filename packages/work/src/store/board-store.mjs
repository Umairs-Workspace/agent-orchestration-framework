import { commandError } from "@aof/contracts/error";
import { createFileWorkItemStore } from "./file-store.mjs";
import { createBoardLinks, itemBoardKey, localBoardItems } from "./board-links.mjs";
import { mutateBoardLifecycle, publishRefined } from "./board-publication.mjs";
import { applyBoardPlacement } from "./board-placement.mjs";
import { BOARD_POLL_INTERVAL_MS, listConflicts, pollBoardChanges, resyncBoardItem } from "./board-conflicts.mjs";

function projectedRecord(item) {
  return {
    boardId: item.id, revision: item.revision,
    metadata: {
      ...item.metadata, title: item.title, status: item.status,
      parent: item.parent, depends: item.depends ?? [],
    },
    fault: item.fault ?? null,
    recordDocument: null,
    recordText: null,
  };
}

// The board answers for the tracked values a record carries, and only those: a record with no
// title or status of its own (a task's .feature) reads as it does over files, never as the
// defaults publication had to give the board item (209/05).
function overlay(local, remote) {
  const merged = { ...local };
  for (const key of ["title", "status"]) if (Object.hasOwn(local, key)) merged[key] = remote[key];
  return merged;
}

async function makeSnapshot({ workspace, board, file, links }, options) {
  const [reply, local, state] = await Promise.all([board.readItems({}), file.snapshot(options), links.read()]);
  const localByKey = await localBoardItems(workspace.workDir, local, state.links);
  const remoteIds = new Map(reply.items.map(row => [row.id, row]));
  // A task's link (219/ADR-007) is never a stream item, whichever store answers.
  const knownIds = new Set(Object.values(state.links).filter(entry => entry.task != null && entry.id != null).map(entry => entry.id));
  const tracked = new Map();
  for (const [key, item] of localByKey) {
    const entry = state.links[key];
    if (entry.id == null) continue;
    knownIds.add(entry.id);
    const remote = remoteIds.get(entry.id);
    const fault = remote?.fault ?? (remote == null
      ? { code: "work-board-linked-item-missing", message: `Missing board ID ${entry.id} linked to ${item.ref}.` } : null);
    tracked.set(item.documentHome, {
      record: remote && projectedRecord(remote),
      fault, boardId: entry.id, revision: entry.revision,
      // A conflicted item answers with the values AOF intends until a resync restores them.
      conflicted: entry.conflict != null,
    });
  }
  const items = [...local.items];
  const remote = new Map();
  const localRefs = new Set(items.map(item => item.ref));
  for (const item of reply.items) {
    if (knownIds.has(item.id) || localRefs.has(item.ref)) continue;
    // An unlinked row with no ref is a team's own item, never AOF's, so it is no stream item (219 F-03).
    if (item.ref == null) continue;
    if (remote.has(item.ref)) throw commandError(`The board returned multiple items for ref ${item.ref}`, "work-board-ambiguous-ref", 409);
    remote.set(item.ref, item);
    const { ref, number, type, slug, parent, backlog, archived } = item;
    items.push({ ref, number, type, slug, parent,
      ...(backlog !== undefined && { backlog }),
      ...(archived === true && { archived }),
    });
  }
  return {
    source: "board",
    token: JSON.stringify([reply.token ?? null, local.token ?? null]),
    authoritative: reply.authoritative !== false && ![...tracked.values()].some(row => row.fault != null),
    fault: reply.fault ?? [...tracked.values()].find(row => row.fault)?.fault ?? null,
    items,
    async read(ref, options = {}) {
      const localRecord = await local.read(ref, options);
      if (localRecord == null) {
        const item = remote.get(ref);
        return item == null || options.documentHome != null ? null : projectedRecord(item);
      }
      const home = options.documentHome ?? local.items.find(item => item.ref === ref)?.documentHome;
      const entry = tracked.get(home);
      // A folder with no record document, as archive leaves it on a board that holds the documents
      // (219/08), answers from the board item its board key links to.
      if (localRecord.fault?.code === "ENOENT" && home != null) {
        const key = await itemBoardKey(workspace.workDir, home);
        const linked = key == null ? null : remoteIds.get(state.links[key]?.id);
        if (linked) return projectedRecord(linked);
      }
      if (!entry || localRecord.fault) return localRecord;
      return {
        ...localRecord,
        metadata: entry.fault || entry.conflicted ? localRecord.metadata : overlay(localRecord.metadata, entry.record.metadata),
        boardId: entry.boardId,
        revision: entry.record?.revision ?? entry.revision,
        fault: entry.fault,
      };
    },
  };
}

// The definition's declared `access`, read and validated without importing its adapter (219/04).
export async function readBoardAccess(workspace, manifest) {
  const { readBoardDefinition } = await import("./board-definition.mjs");
  return (await readBoardDefinition(workspace, manifest)).definition.access ?? "any";
}

export function createBoardWorkItemStore(workspace, manifest) {
  let selection;
  const file = createFileWorkItemStore(workspace.workDir);
  const board = () => selection ??= import("./board-definition.mjs").then(async ({ loadBoardDefinition }) => {
    const selected = await loadBoardDefinition(workspace, manifest);
    return { workspace, board: selected, file, links: createBoardLinks(workspace, selected.manifestPath, selected.definition.board, { identity: selected.definition.identity }) };
  });

  return {
    async snapshot(options) {
      return makeSnapshot(await board(), options);
    },
    async changeToken() {
      const { board: selected } = await board();
      return JSON.stringify([(await selected.readItems({})).token ?? null, await file.changeToken()]);
    },
    async readItems(input) { return (await board()).board.readItems(input); },
    async readChanges(input) { return (await board()).board.readChanges(input); },
    async applyChanges(input) { return (await board()).board.applyChanges(input); },
    async boardCapabilities() {
      const { board: { definition, accessProbe, copyAttachment, dryRun, setup } } = await board();
      return { attachments: definition.capabilities?.attachments, accessProbe, copyAttachment, dryRun, setup };
    },
    async boardConflicts(options) {
      return listConflicts(await (await board()).links.read(), options);
    },
    async pollChanges() {
      return pollBoardChanges(await board());
    },
    // A document conflict is settled first, by pushing the operator's text (219/ADR-007); a
    // conflict on tracked values is then restored as 209/ADR-003 describes.
    async resync(input) {
      const context = await board();
      if (context.board.documents !== "board") return resyncBoardItem(context, input);
      const { resyncBoardDocuments } = await import("./board-documents.mjs");
      const documents = await resyncBoardDocuments(context, input);
      if (documents.reason === "no-document-conflict" || documents.pendingTracked) {
        const tracked = await resyncBoardItem(context, input);
        return documents.resynced ? { ...tracked, documents: documents.documents } : tracked;
      }
      return documents;
    },
    // Pulls or pushes the documents of an item, its ancestors and its descendants, or of every
    // linked item with no ref. A board that does not hold the documents answers skipped.
    async syncDocuments(input) {
      const context = await board();
      if (context.board.documents !== "board") return { ref: input.ref ?? null, direction: input.direction, skipped: "repository-documents" };
      const { syncBoardDocuments } = await import("./board-documents.mjs");
      return syncBoardDocuments(context, input);
    },
    // The launcher arms one observation per workspace. Polls never overlap, and a poll that finds
    // the journal claimed by a writer waits for the next interval. The interval is the caller's,
    // then the definition's `poll.intervalMs`, then the default (219/ADR-001).
    observe(options = {}) {
      let running = null;
      let timer = null;
      let disposed = false;
      const report = error => { if (error?.code !== "work-board-busy") options.reportDegrade?.("work-board-poll", error); };
      const tick = () => {
        running ??= this.pollChanges().catch(report).finally(() => { running = null; });
      };
      const interval = options.boardPollIntervalMs != null
        ? Promise.resolve(options.boardPollIntervalMs)
        : board().then(({ board: selected }) => selected.pollIntervalMs ?? BOARD_POLL_INTERVAL_MS);
      interval.then(intervalMs => {
        if (disposed) return;
        timer = setInterval(tick, intervalMs);
        timer.unref?.();
        tick();
      }, report);
      return { dispose() { disposed = true; clearInterval(timer); } };
    },
    async mutate(request, runtime) {
      const context = await board();
      if (request.operation === "publish") return publishRefined(context, request.input);
      if (request.operation === "publish-stream") {
        const { previewStream, publishStream } = await import("./board-migration.mjs");
        return request.input?.dryRun ? previewStream(context) : publishStream(context);
      }
      if (request.operation === "status" || request.operation === "rollback") return mutateBoardLifecycle(context, request);
      return applyBoardPlacement(context, request, runtime);
    },
  };
}
