import path from "node:path";
import { STEP } from "@aof/contracts/work-plan";
import { boardDocuments, readWorkItemView, resolveWorkItemStore } from "./store/work-item-store.mjs";

// Domain-owned effect handlers. Core supplies the services; this package imports no assembled application.
// 229/08 — the runs of a plan step that is not a session: an approval asked, a benchmark run. Neither is work on
// the item, so neither starts it, pins its contract base or rolls it back.
const PLAN_STEP_RUN_PHASES = Object.freeze([STEP.approve, STEP.benchmark]);

export function createWorkEffects(getServices) {
  if (typeof getServices !== 'function') throw new TypeError('createWorkEffects requires a service provider.');
  async function eventWorkspace(event, ctx, loadWorkspace) {
    const root = event.payload?.workspaceRoot;
    const candidates = [ctx.workspace, ctx.trackingWorkspace];
    if (root != null) return candidates.find(workspace => workspace?.projectRoot === root) ?? await loadWorkspace(root);
    // Old events omit the publication root. Recover tracking ownership from the item,
    // never from the unrelated workspace currently draining this journal.
    const itemDir = event.payload?.itemDir;
    const owns = workspace => {
      if (!workspace?.workDir || !itemDir) return false;
      const relative = path.relative(workspace.workDir, itemDir);
      return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
    };
    const live = candidates.find(owns);
    if (live) return live;
    const loaded = itemDir && typeof loadWorkspace === "function" ? await loadWorkspace(itemDir) : null;
    return owns(loaded) ? loaded : null; // legacy standalone record fixtures have no workspace
  }

  async function advanceStatusOnRunStart(event, ctx = {}) {
    const { setItemStatus, typeHasRecordDoc, loadWorkspace } = await getServices();
    const { ref, itemDir, itemType, phase } = event.payload ?? {};
    // A mint site with no local folder (the worker's no-workspace path) has no record doc
    // to move; nothing is owed rather than a fabricated path (the ADR-010/R6.4 reading).
    if (!itemDir) return { skipped: true, reason: "no-item-dir" };
    // 147/01 — A REPAIR RUN NEVER STARTS ITS ITEM. The loop mints it on the ref whose LANE halted
    // (a lane that would not merge home or reopen); the item's own status lives in that lane, and a
    // move in the primary would both lie about it and collide with the lane's record when the repair
    // merges it home. Bookkeeping about the lane, never work on the item: nothing is owed.
    if (phase === "repair") return { skipped: true, reason: "repair-run" };
    // 222/02 — nor does a code review run: it judges a build already made, so the item was started
    // by that build and the review owes its status nothing.
    if (phase === "review") return { skipped: true, reason: "review-run" };
    // 229/08 — nor does a plan step that is not a session: asking an approval or running a benchmark starts nothing.
    if (PLAN_STEP_RUN_PHASES.includes(phase)) return { skipped: true, reason: `${phase}-run` };
    // …and neither does an item whose TYPE carries none. An adhoc top-level `task` is a
    // folder holding one `.feature` and nothing else — "a task has no status field"
    // (add-task) — so there is no status to advance and no fault in there not being one.
    // Stated HERE rather than at the writer (74/01): the writer is right to refuse, because
    // a caller that asked it to move a status did ask for something impossible; it is this
    // reactor that was never owed the move.
    if (!typeHasRecordDoc(itemType)) return { skipped: true, reason: "type-has-no-record-doc" };
    try {
      const workspace = await eventWorkspace(event, ctx, loadWorkspace);
      await setItemStatus({ ref, dir: itemDir, type: itemType }, "in-progress", { expectFrom: ["not-started", "blocked"], ...(workspace ? { workspace } : {}) });
      return { advanced: true, status: "in-progress" };
    } catch (error) {
      if (error?.code === "status-edge-not-applicable") return { skipped: true, reason: "status-edge-not-applicable" };
      throw error;
    }
  }

  // 228/ADR-001 §1 — THE CONTRACT BASE IS CAPTURED WHEN THE BUILD STARTS. The snapshot is written here and
  // nowhere else (FF-22801): the first `run.started` of a story whose tasks exist pins the working tree
  // under `refs/aof/ratchet/<ref-slug>`, once. A refine run is also a `run.started` and the event does not
  // tell the phases apart (RESEARCH R3), so only the two phases advance-status skips are skipped here —
  // a repair is bookkeeping about a lane, and a review judges a build that already happened.
  async function snapshotContractOnRunStart(event, ctx = {}) {
    const { contractSnapshot, loadWorkspace } = await getServices();
    const { ref, itemDir, itemType, phase } = event.payload ?? {};
    if (!itemDir) return { skipped: true, reason: "no-item-dir" };
    if (itemType !== "story") return { skipped: true, reason: "not-a-story" };
    if (phase === "repair") return { skipped: true, reason: "repair-run" };
    if (phase === "review") return { skipped: true, reason: "review-run" };
    // 229/08 — an approval or a benchmark builds nothing, so it pins no contract base.
    if (PLAN_STEP_RUN_PHASES.includes(phase)) return { skipped: true, reason: `${phase}-run` };
    const workspace = await eventWorkspace(event, ctx, loadWorkspace);
    if (!workspace?.projectRoot) return { skipped: true, reason: "no-workspace" };
    return await contractSnapshot.take({ projectRoot: workspace.projectRoot, ref, itemDir });
  }

  async function rollbackStatusIfFailed(event, ctx = {}) {
    const { rollbackItemStatus, typeHasRecordDoc, loadWorkspace } = await getServices();
    const { outcome, ref, itemDir, itemType, phase } = event.payload ?? {};
    if (outcome !== "failed") return { skipped: true, reason: "outcome-not-failed" };
    // 147/01 — the mirror of the start: a repair run that failed did not start its item, so it has
    // nothing to roll back; the item's status is the lane's and is left exactly as it stands.
    if (phase === "repair") return { skipped: true, reason: "repair-run" };
    // 222/02 — a failed code review leaves the build it judged standing: the story stays where that
    // build put it, and the loop's retry or halt decides what happens next.
    if (phase === "review") return { skipped: true, reason: "review-run" };
    if (PLAN_STEP_RUN_PHASES.includes(phase)) return { skipped: true, reason: `${phase}-run` };
    // The advance-status mirror: an item type that carries no record doc was never owed a
    // rollback either, and must not be reported as a document fault.
    if (!typeHasRecordDoc(itemType)) return { skipped: true, reason: "type-has-no-record-doc" };
    try {
      const workspace = await eventWorkspace(event, ctx, loadWorkspace);
      await rollbackItemStatus({ ref, dir: itemDir, type: itemType }, "not-started", workspace ? { workspace } : undefined);
      return { rolledBack: true };
    } catch (error) {
      if (error?.code === "rollback-not-applicable") {
        return { skipped: true, reason: "rollback-not-applicable" };
      }
      throw error;
    }
  }

  async function remapRunRecordRefs(event, ctx = {}) {
    const { loadWorkspace, listItems, rewriteRunItemRef, contractSnapshot } = await getServices();
    const { workspaceRoot, remap } = event.payload ?? {};
    if (!workspaceRoot) return { skipped: true, reason: "no-workspace-root" };
    if (!Array.isArray(remap) || remap.length === 0) return { skipped: true, reason: "empty-remap" };
    const workspace = await eventWorkspace(event, ctx, loadWorkspace);
    const items = await listItems(workspace.workDir, { view: await readWorkItemView(workspace) });
    const byRef = new Map(items.map((item) => [item.ref, item]));
    let rewritten = 0;
    for (const { from, to } of remap) {
      const item = byRef.get(to);
      if (!item) continue; // the item moved again, or was removed — nothing owed here
      rewritten += (await rewriteRunItemRef(item, { from, to })).rewritten;
    }
    // 228/ADR-001 — a story's contract snapshot is keyed by its ref, so it moves with the ref. This is the one
    // place a snapshot is re-keyed (FF-22801): it MOVES an existing snapshot and never creates one.
    const snapshots = typeof contractSnapshot?.rekey === "function" && workspace?.projectRoot
      ? await contractSnapshot.rekey(workspace.projectRoot, remap)
      : { moved: [], conflicts: [] };
    return { rewritten, snapshots };
  }

  // 219/ADR-007 — a board that holds the documents: a run pulls the board's changes when it starts
  // and pushes its own when it ends, for its item, its ancestors and its descendants. A workspace
  // whose documents live in the repository is owed nothing, so no step is journalled for it.
  const SYNC_BUSY_RETRIES = 5;
  const holdsDocuments = async (_payload, ctx = {}) => {
    const workspace = ctx.workspace ?? ctx.trackingWorkspace;
    return workspace != null && await boardDocuments(workspace) === "board";
  };
  function syncDocuments(direction) {
    return async (event, ctx = {}) => {
      const { loadWorkspace } = await getServices();
      const { ref, phase } = event.payload ?? {};
      if (phase === "repair") return { skipped: true, reason: "repair-run" };
      const workspace = await eventWorkspace(event, ctx, loadWorkspace);
      if (!workspace || !ref) return { skipped: true, reason: "no-workspace" };
      const store = resolveWorkItemStore(workspace);
      if (typeof store.syncDocuments !== "function") return { skipped: true, reason: "local-file-mode" };
      // A poll holds the journal's claim for a moment; the sync waits for it rather than failing.
      for (let attempt = 1; ; attempt++) {
        try {
          return await store.syncDocuments({ ref, direction });
        } catch (error) {
          if (error?.code !== "work-board-busy" || attempt >= SYNC_BUSY_RETRIES) throw error;
          await new Promise(resolve => setTimeout(resolve, 200 * attempt));
        }
      }
    };
  }

  async function stampRulingEvidence(event) {
    const { appendRuling } = await getServices();
    const { workspaceRoot, rulingId, ruling } = event.payload ?? {};
    const result = await appendRuling(workspaceRoot, { rulingId: rulingId ?? event.eventId, ruling });
    return {
      recorded: true,
      appended: result.appended,
      path: result.path,
      total: result.total,
      ...(result.appended ? {} : { reason: result.reason }),
    };
  }


  return Object.freeze({ name: '@aof/work', events: Object.freeze({
    "run.started": Object.freeze([
      Object.freeze({ key: "advance-status", locus: "checkout", apply: advanceStatusOnRunStart }),
      Object.freeze({ key: "pull-board-documents", locus: "checkout", applies: holdsDocuments, apply: syncDocuments("pull") }),
      Object.freeze({ key: "snapshot-contract", locus: "checkout", apply: snapshotContractOnRunStart }),
    ]),
    "run.completed": Object.freeze([
      Object.freeze({ key: "rollback-status", locus: "checkout", apply: rollbackStatusIfFailed }),
      Object.freeze({ key: "push-board-documents", locus: "checkout", applies: holdsDocuments, apply: syncDocuments("push") }),
    ]),
    "stream.reindexed": Object.freeze([
      Object.freeze({ key: "remap-run-refs", locus: "checkout", apply: remapRunRecordRefs }),
    ]),
    "harness.ruled": Object.freeze([
      Object.freeze({ key: "stamp-evidence", locus: "checkout", apply: stampRulingEvidence }),
    ]),
  }) });
}
