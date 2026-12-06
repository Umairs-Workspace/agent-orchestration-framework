import { randomUUID } from "node:crypto";
import { commandError } from "@aof/contracts/error";
import { localBoardItems } from "./board-links.mjs";
import { desiredBoardValues, matchesTracked, normalizedRef, taskDesiredValues } from "./board-publication.mjs";

// A conflict is a durable latch on the link entry, distinct from `pending` (AOF's own write in
// flight) and `acknowledged` (the values AOF last verified). Only a verified resync clears it.

export const BOARD_POLL_INTERVAL_MS = 5_000;

function topRef(ref) {
  return String(ref).split("/")[0].replace(/^0+(?=\d)/, "");
}

// A conflict on tracked values, as 209/ADR-003 latches it. A latch that names only documents
// (219/ADR-007) carries `tracked: false`; a later tracked latch clears that flag and keeps them.
export function trackedConflict(conflict) {
  return conflict != null && conflict.tracked !== false;
}

export function latchDocuments(entry, names) {
  const documents = [...new Set([...entry.conflict?.documents ?? [], ...names])].sort();
  entry.conflict = entry.conflict == null
    ? { revision: entry.revision ?? null, deleted: false, tracked: false, documents, observedAt: new Date().toISOString() }
    : { ...entry.conflict, documents };
}

export function conflictError(entry) {
  const { revision, deleted, documents } = entry.conflict;
  if (!trackedConflict(entry.conflict)) {
    const named = documents.join(", ");
    const error = commandError(
      `${entry.ref}'s ${named} changed on the board and in wiki/work on the same lines; neither side was written. The board's text is beside each as <file>.board. Settle the file in wiki/work, then run "aof work board resync ${entry.ref}".`,
      "work-board-document-conflict", 409);
    error.detail = { ref: entry.ref, id: entry.id, documents, resync: `aof work board resync ${entry.ref}` };
    return error;
  }
  const what = deleted
    ? `Board item ${entry.id} linked to ${entry.ref} was deleted on the board. Restore it there before running "aof work board resync ${entry.ref}".`
    : `Board item ${entry.id} linked to ${entry.ref} was changed on the board at revision ${revision}. Run "aof work board resync ${entry.ref}" to restore AOF's tracked values.`;
  const error = commandError(what, "work-board-conflict", 409);
  error.detail = { ref: entry.ref, id: entry.id, revision, deleted: deleted === true, resync: `aof work board resync ${entry.ref}` };
  return error;
}

// Every recorded conflict, or with `within` only those a workflow scoped to that ref must stop for:
// a conflict anywhere under the same top-level ref (209/03 Q2).
export function listConflicts(state, { within } = {}) {
  return Object.values(state.links)
    .filter(entry => entry.conflict != null && (within == null || topRef(entry.ref) === topRef(within)))
    .map(entry => ({
      ref: entry.ref, id: entry.id, revision: entry.conflict.revision, deleted: entry.conflict.deleted === true,
      ...(entry.conflict.documents && { documents: entry.conflict.documents }),
    }));
}

// 219/ADR-002: on a compare board an edit landing between AOF's read and its unguarded write is
// overwritten, and the board's values give no sign of it. Each acknowledged write keeps the window
// from the revision AOF read to the one it acknowledged; a foreign revision the feed reports inside
// it is a teammate's overwritten edit. A change after the window is judged by its values, as on a
// provider board (219/00 Q1). The poll drops a window once the feed has reported past it.
const WRITE_WINDOW_LIMIT = 16;

export function recordWriteWindow(entry, from, to) {
  entry.writeWindows = [...(entry.writeWindows ?? []), { from, to }].slice(-WRITE_WINDOW_LIMIT);
}

function overwritten(entry, revision) {
  return (entry.writeWindows ?? []).some(({ from, to }) => from < revision && revision <= to);
}

function pruneWindows(entry, reported) {
  const kept = (entry.writeWindows ?? []).filter(({ to }) => to > reported);
  if (kept.length === (entry.writeWindows?.length ?? 0)) return false;
  if (kept.length) entry.writeWindows = kept;
  else delete entry.writeWindows;
  return true;
}

function latch(entry, revision, deleted = false) {
  if (trackedConflict(entry.conflict) && entry.conflict.deleted === deleted && entry.conflict.revision >= revision) return false;
  const documents = entry.conflict?.documents;
  entry.conflict = { revision, deleted, ...(documents && { documents }), observedAt: new Date().toISOString() };
  return true;
}

// Classify one linked entry against what the board now holds. `observed` is the mapped item, or
// null when the board authoritatively no longer has it.
export function classifyObserved(entry, observed) {
  if (observed == null) return latch(entry, entry.conflict?.revision ?? entry.revision, true);
  if (observed.revision == null || observed.revision <= entry.revision) return false;
  // AOF's own write can be observed before its response arrives; reconcile acknowledges it.
  if (entry.pending && matchesTracked(observed, entry.pending.desired)) return false;
  if (!trackedConflict(entry.conflict) && matchesTracked(observed, entry.acknowledged)) {
    entry.revision = observed.revision;
    return true;
  }
  return latch(entry, observed.revision);
}

async function readLinked(board, ids) {
  if (ids.length === 0) return new Map();
  const reply = await board.readItems({ ids });
  if (reply.authoritative === false || reply.fault) {
    throw commandError("Board readback is unavailable.", "work-board-readback", 409);
  }
  return new Map(reply.items.map(item => [item.id, item]));
}

// One poll. The feed is read before linked items are compared, so a change landing between the two
// is either seen by the comparison or after the saved position. The position is saved last: a poll
// that stops early is repeated from the earlier position.
//
// The board is read OUTSIDE the journal's write claim, which refuses a second claimant at once:
// held across these reads, a poll would refuse an operator's status change several times a minute.
// The claim is taken only to classify against the journal as it then stands, so a write AOF
// acknowledged meanwhile is never mistaken for a teammate's edit.
export async function pollBoardChanges({ board, links }) {
  const compare = board.guard === "compare";
  const seen = await links.read();
  const cursor = seen.feed?.cursor ?? null;
  let reply = await board.readChanges(cursor == null ? {} : { cursor });
  let compareAll = cursor == null;
  if (reply.coverage === false) {
    reply = await board.readChanges({});
    compareAll = true;
  }
  const changed = new Map();
  for (const change of reply.changes ?? []) {
    const previous = changed.get(change.id) ?? { deleted: false, foreign: [], reported: -Infinity };
    changed.set(change.id, {
      deleted: previous.deleted || change.deleted === true,
      foreign: change.foreign === true ? [...previous.foreign, change.revision] : previous.foreign,
      reported: Math.max(previous.reported, change.revision ?? -Infinity),
    });
  }
  const linked = Object.values(seen.links).filter(entry => entry.id != null && entry.acknowledged);
  const subjects = new Set((compareAll ? linked : linked.filter(entry => changed.has(entry.id))).map(entry => entry.key));
  const observed = await readLinked(board, linked.filter(entry => subjects.has(entry.key)).map(entry => entry.id));
  return links.claim(async (state, save) => {
    // Another poll advanced the position first; its observations stand and this one is dropped.
    if ((state.feed?.cursor ?? null) !== cursor) return { cursor: state.feed?.cursor ?? null, conflicts: listConflicts(state) };
    let dirty = false;
    for (const entry of Object.values(state.links)) {
      if (!subjects.has(entry.key) || entry.id == null || !entry.acknowledged) continue;
      const fed = changed.get(entry.id);
      if (compare && fed) {
        for (const revision of fed.foreign) if (overwritten(entry, revision) && latch(entry, revision)) dirty = true;
        if (pruneWindows(entry, fed.reported)) dirty = true;
      }
      const current = fed?.deleted ? null : observed.get(entry.id) ?? null;
      if (classifyObserved(entry, current)) dirty = true;
    }
    if (dirty) await save();
    state.feed = { cursor: reply.cursor ?? cursor };
    await save();
    return { cursor: state.feed.cursor, conflicts: listConflicts(state) };
  });
}

function sameValues(observed, desired) {
  return observed != null && observed.revision != null && matchesTracked(observed, desired);
}

export async function resyncBoardItem({ workspace, board, file, links }, { ref }) {
  return links.claim(async (state, save) => {
    const local = await file.snapshot();
    const linkedItems = await localBoardItems(workspace.workDir, local, state.links);
    const found = [...linkedItems].find(([, item]) => item.ref === ref);
    // A task is linked with no folder of its own (219/ADR-007): found by its ref in the journal.
    const task = found ? null : Object.values(state.links).find(entry => entry.task != null && entry.id != null && normalizedRef(entry.ref) === normalizedRef(ref));
    if (!found && !task) {
      if (local.items.some(item => item.ref === ref)) return { ref, resynced: false, reason: "not-linked" };
      throw commandError(`No work item matches ${ref}.`, "ref-not-found", 404);
    }
    const entry = task ?? state.links[found[0]];
    if (!trackedConflict(entry.conflict)) return { ref, id: entry.id, resynced: false, reason: "no-conflict" };
    const desired = task
      ? await taskDesiredValues(workspace.workDir, local, state.links, entry)
      : await desiredBoardValues(found[1], local, state.links, { leftOff: entry.leftOff });
    const [before] = (await board.readItems({ ids: [entry.id] })).items.filter(row => row.id === entry.id);
    if (before == null) {
      latch(entry, entry.conflict.revision, true);
      await save();
      throw conflictError(entry);
    }
    const operationKey = randomUUID();
    // A compare board cannot check a revision: the write goes out unguarded and the readback
    // below decides, and its window lets the next poll catch an edit it overwrote (219/ADR-002).
    const compare = board.guard === "compare";
    let reply;
    try {
      reply = await board.applyChanges({ changes: [{
        ...desired, key: operationKey, correlationKey: entry.key, id: entry.id,
        ...(!compare && { expectedRevision: before.revision }),
      }] });
    } catch {
      reply = null;
    }
    const write = reply?.results?.find(result => result.key === operationKey);
    const [after] = (await board.readItems({ ids: [entry.id] })).items.filter(row => row.id === entry.id);
    const verified = write?.outcome === "applied"
      ? sameValues(after, desired) && after.revision === write.revision
      : write == null && sameValues(after, desired) && after.revision > before.revision;
    if (!verified) {
      if (after == null) latch(entry, entry.conflict.revision, true);
      else latch(entry, Math.max(after.revision, entry.conflict.revision));
      await save();
      throw conflictError(entry);
    }
    Object.assign(entry, { id: after.id, revision: after.revision, acknowledged: desired, desired, pending: null, conflict: null });
    if (compare) recordWriteWindow(entry, before.revision, after.revision);
    await save();
    return { ref, id: entry.id, revision: entry.revision, resynced: true };
  });
}
