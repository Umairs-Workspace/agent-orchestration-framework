import path from "node:path";
import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import { writeText } from "@aof/foundation/fs";
import { readLoopDeclaration } from "@aof/work-loop/engine";
import { currentRunPhase } from "@aof/contracts/legacy-run-values";

export const DEFAULT_PRESENCE_STALENESS_SECONDS = 90;

// Application policy enters explicitly; constructing the service opens no stores or timers.
export function createMeshPresence({ meshDir, presenceRecordPath, readRuns, readRun, isStale, STOP_LEVELS, loopStopsDir, readStopRequest, readSessionRecordsForNode, isSessionLive, resolveSessionTtlSeconds, openGlobalWorkProjectionStore, readNodeRunningRuns, globalMeshPaths }) {
// src/mesh/presence.mjs — the PRESENCE dimension (milestone 23 / story 00, ADR-002):
// the presence-record assembly + the node-staleness predicate + the activeRuns read
// of the run records + the absence-tolerant presence read. Presence is a derived
// machine-global record under the global mesh root; it is not a second authority over
// the canonical run/work records.
//
// THE WRITE-SCOPE DISCIPLINE (ADR-002 / fitness #3, acd-presence-write-scope, the
// 22/ADR-002 carry-forward): every presence write joins the m22-RESERVED
// presenceRecordPath / meshDir seam and routes through the atomic temp+rename
// writeText seam (19/R2) — NEVER a bare writeFile. This module references ZERO
// record-doc filename (SPEC.md/STORY.md/STATE.md/SESSION.md): record-doc resolution
// lives in work.mjs, never here. The presence record is persisted OPAQUE / AS-IS
// (pretty JSON), so a read-back is byte-equivalent.
//
// THE RECORD IS DERIVED / REBUILDABLE (22/ADR-003 discipline): a projection of the
// install's clock + its run records, NEVER a second authority. Re-deriving it from
// the same inputs yields a content-equivalent record. activeRuns is a READ of the run
// records m20/m19 own — it does NOT re-implement a run scan and does NOT mutate a run
// record (it reads the run dimension and publishes to the presence dimension).
// 19/R2 / 20/ADR-007 — every record write routes through the atomic temp+rename seam
// (the Windows renameWithRetry is load-bearing on this platform). Never a bare writeFile.
// The m22-RESERVED presence seam + the partition root — presence writes the SAME
// path-safe, one-node-per-path partition form node records use (22/ADR-002). meshDir
// is re-exported so a consumer (the write-scope grep + mesh:status) reaches the root
// through one import.
// The m20 liveness source: readRuns(item) reads an item's run records (the 23 → 20 → 19
// seam — a READ, never a re-scan), and isStale is the EXACT staleness shape the node
// layer reuses (never a parallel heartbeat — the SPEC §Dependencies constraint). Both
// are imported, not re-derived, so the two layers provably share one definition.
// milestone 130 / story 03 (ADR-005 §1) — the loop dimension: presence READS the standing
// stop request for each live loop through story 01's ONE module (never a path of its own —
// FF-13001) and speaks its two words through STOP_LEVELS; "usable" is the declaration read's
// own five-key rule (src/work/loop.mjs, `usableDeclaration`), applied one run at a time.
// milestone 38 / story 00 (ADR-001/002) — the session dimension: presence READS the
// live (non-expired) session records for this node's projection, exactly as it reads
// (never mutates) the run records for activeRuns. isSessionLive/resolveSessionTtlSeconds
// are the ONE shared TTL predicate (never a parallel staleness rule here either).
// milestone 38 / story 00 (ADR-003) — resolveNodeWorkspaces is the ONE seam that
// reaches the global store to read the global_node_workspaces registry. It is the
// SANCTIONED indirection mesh-launcher.mjs calls (never importing
// global-work-store.mjs / openGlobalWorkProjectionStore itself — the SAME
// acd-global-publisher-single-seam discipline mesh-assignment-reclaim.mjs's
// runControlDispatchReclaimTick already keeps for the dispatch/reclaim driver): the
// launcher gains no NEW direct SQLite dependency, it reaches the registry only
// through this presence-dimension seam.

// The DOCUMENTED default node-staleness threshold, in seconds (ADR-002 — the
// config.mesh.presence.stalenessSeconds fallback). A node whose last heartbeat is
// older than this is rendered stale; a config value that is absent / malformed /
// negative / null falls back to THIS single source so the "documented default"
// assertion has one home. 90s sits comfortably above the default propagation cadence,
// so a node that has published recently is not falsely flagged stale.

// ----------------------------------------------------- the activeRuns read ----

// The in-flight run ids across the work items — READ from the run records (the
// 23 → 20 → 19 seam, ADR-002). For each item, readRuns(item) (m20's normalised read),
// filtered to state === "running" (the SOLE in-flight state — queued is pre-running,
// done/failed/cancelled are terminal, per the closed transition table), mapped to
// runId. This is a READ: it calls NO write/transition verb (heartbeat/persist/
// applyTransition), so a heartbeat leaves every run record BYTE-UNCHANGED. The item
// list is passed in (the reclaimStaleRuns item-list-as-input shape) — no single-
// directory assumption baked in.
async function readActiveRuns(items) {
  const runIds = [];
  for (const item of items) {
    const runs = await readRuns(item);
    for (const run of runs) {
      if (run.state === "running") runIds.push(run.runId);
    }
  }
  return runIds;
}

// ----------------------------------------------------- the activeLoops read ----

// The ELEVEN keys of a loop entry, in the one frozen order every producer emits (130/ADR-005
// §1). `stop` is the standing request's word — null | "drain" | "cancel" — and trails.
// 162/ADR-003 §1 APPENDS three after `stop`, read off the same latest running run:
// `sessionId` (its captured session), `driveStartedAt` (its `createdAt`) and `lastActivityAt`
// (its consumed `heartbeatAt` — the one field the heartbeat consumer writes and the loop's
// stall bound reads back, so "quiet" means one thing on every face).
const LOOP_ENTRY_KEYS = Object.freeze(["loopRunId", "workspaceId", "scope", "level", "cap", "phase", "cycle", "ref", "runId", "supervised", "stop", "sessionId", "driveStartedAt", "lastActivityAt"]);

// The word for a request's level through the ONE map (ADR-001 §2): a record whose level is not
// in the map — impossible for a record `readStopRequest` admits — reads as no request at all.
function stopWordFor(request) {
  if (request == null) return null;
  return Object.entries(STOP_LEVELS).find(([, level]) => level === request.level)?.[0] ?? null;
}

// "Latest" is the declaration read's own order — `createdAt`, then `runId` (`compareRuns`,
// src/work/loop.mjs) — so the entry names the same run `readLoopDeclaration` would resolve.
function laterRun(left, right) {
  const leftTime = String(left.createdAt ?? "");
  const rightTime = String(right.createdAt ?? "");
  if (leftTime !== rightTime) return leftTime < rightTime ? right : left;
  return String(left.runId ?? "") < String(right.runId ?? "") ? right : left;
}

// The default request read: story 01's absence-tolerant read under the ONE home. It answers
// null for an absent or unparseable file (ADR-001 §2 — one degrade event, never a throw), and
// a loopRunId the module refuses as a filename segment is caught here for the same reason:
// this is a READ inside the presence tick, and nothing in it may take the tick down.
async function readStopRequestFor(loopRunId) {
  try {
    return await readStopRequest(loopStopsDir(), loopRunId);
  } catch {
    return null;
  }
}

// readActiveLoops(items, { workspaceId, stopRequestFor }) — the LIVE-LOOP read beside
// readActiveRuns (130/ADR-005 §1-§2): over the SAME readRuns read, every `running` run whose
// `brief.loop` is USABLE (the five-key rule the declaration read owns — `readLoopDeclaration`
// over that one run answers null otherwise) contributes to ONE entry per `loopRunId`, the
// LATEST such run naming `ref` (its itemRef) and `runId`. Fourteen keys, frozen order:
//   { loopRunId, workspaceId, scope, level, cap, phase, cycle, ref, runId, supervised, stop,
//     sessionId, driveStartedAt, lastActivityAt }
// The values are COPIED, not validated: `cap: 0` rides as 0 and a missing `cycle` as null —
// how the line renders them is the fleet's question. `supervised` is the one field read by the
// mint's own fail-closed rule (126/02 — only the boolean `true` raises it), exactly as the
// declaration read projects it. Liveness is not this read's question either: a `running` run
// with a stale heartbeat is listed exactly as `activeRuns` lists it. Entry order is encounter
// order over the items handed in (the UI sorts). `stop` is the standing request's word, read
// through `stopRequestFor(loopRunId)` (default: story 01's module under the ONE home) and
// mapped by STOP_LEVELS — a `honoured` request still maps by level, the loop is exiting.
// A READ: no run record and no request file is written or moved.
async function readActiveLoops(items, { workspaceId = null, stopRequestFor = readStopRequestFor } = {}) {
  const runs = [];
  for (const item of items) runs.push(...await readRuns(item));
  return loopEntriesFor(runs, { workspaceId, stopRequestFor });
}

// loopEntriesFor(runs, { workspaceId, stopRequestFor, lastActivityFor }) — the loop-entry
// assembly both run sources share (167/ADR-008): the item walk above and the store read below
// hand it their `running` records and get the same fourteen-key entries back, so "a loop entry"
// has one spelling whatever read produced the runs. `lastActivityFor(run)` is where the one
// field the heartbeat moves comes from — by default the run's own `heartbeatAt` as handed in;
// the store read overrides it with a read of the record on disk, because the heartbeat writes
// that field without raising an event, so the store's copy is as old as the run's last event.
async function loopEntriesFor(runs, { workspaceId = null, stopRequestFor = readStopRequestFor, lastActivityFor = async (run) => run.heartbeatAt ?? null } = {}) {
  const latestByLoop = new Map();
  for (const run of runs) {
    if (run.state !== "running") continue;
    if (readLoopDeclaration([run]) == null) continue;
    const loopRunId = run.brief.loop.loopRunId;
    const prior = latestByLoop.get(loopRunId);
    // A Map keeps its insertion position on `set`, so the entry order stays the FIRST
    // encounter's while the value follows the latest run.
    latestByLoop.set(loopRunId, prior == null ? run : laterRun(prior, run));
  }
  const loops = [];
  for (const [loopRunId, run] of latestByLoop) {
    const loop = run.brief.loop;
    const request = await stopRequestFor(loopRunId);
    const entry = {
      loopRunId,
      workspaceId,
      scope: loop.scope,
      level: loop.level,
      cap: loop.cap,
      phase: currentRunPhase(loop.phase) ?? null,
      cycle: loop.cycle ?? null,
      ref: run.itemRef ?? null,
      runId: run.runId,
      supervised: loop.supervised === true,
      stop: stopWordFor(request),
      // Read, never consumed: presence is a READ, so it takes the heartbeat the drive's own
      // stall check last consumed rather than draining the queue itself.
      sessionId: run.sessionId ?? null,
      driveStartedAt: run.createdAt ?? null,
      lastActivityAt: await lastActivityFor(run),
    };
    loops.push(Object.fromEntries(LOOP_ENTRY_KEYS.map((key) => [key, entry[key]])));
  }
  return loops;
}

// ------------------------------------------------ the store read of this node's runs ----

// readStoreActivity(nodeId, workspaces, options) → Map<workspaceId, { runIds, loops }> — the
// presence TICK's read of what is running on this node (167/ADR-008). The workspaces put their
// own runs into `work_item_runs` through the ledger (`publish-run`, packages/mesh/src/effects.mjs),
// so the tick reads them back from the store, in ONE query over the handle it already holds, for
// every workspace it resolved. It calls no `readRuns` and reads no item's runs/ folder: a tick's
// cost no longer grows with the size of the work trees it covers (FF-16705).
//
//   workspaces — [{ workspaceId, items }]: the id each row is keyed on, and that workspace's
//                enumerated LOCAL items (the tick already has them), which is how a loop's one
//                record read finds the run's folder.
//   options    — { openStore, globalWorkStoreOptions, stopRequestFor }: the tick's shared opener
//                and store options (the hermetic-test seam every other store caller exposes).
//
// Only this node's rows count: a running row another node reported for the same workspace is
// that node's run, and the cached half of the launcher's union already covers the items this
// machine does not hold. A workspace that does not propagate has no rows, so its runs are not in
// this node's presence (ADR-008). A loop's `lastActivityAt` alone still comes off disk — the
// heartbeat writes a running run's `heartbeatAt` without raising an event — read from that one
// run's own record through `readRun`, one read per running loop run and never one per item; a
// record that cannot be read falls back to the row's copy. FAILURE-ISOLATED: a store that cannot
// be opened or queried answers nothing running this tick, never a thrown error inside the tick.
async function readStoreActivity(nodeId, workspaces, options = {}) {
  const out = new Map();
  const wanted = [];
  for (const workspace of workspaces) {
    if (typeof workspace?.workspaceId !== "string" || workspace.workspaceId.length === 0) continue;
    out.set(workspace.workspaceId, { runIds: [], loops: [] });
    wanted.push(workspace);
  }
  if (wanted.length === 0 || typeof nodeId !== "string" || nodeId.length === 0) return out;

  const openStore = options.openStore ?? openGlobalWorkProjectionStore;
  const storeOptions = options.globalWorkStoreOptions ?? {};
  // `options.runningRows` are the rows a caller already holds for a store it KNOWS is unchanged (the
  // daemon's quiet tick, 167/ADR-010); `options.onRunningRows` hands it the ones read here.
  let rows = options.runningRows ?? null;
  if (rows == null) {
    let store;
    try {
      store = await openStore({ ...storeOptions, paths: storeOptions.paths ?? globalMeshPaths(storeOptions) });
    } catch {
      return out;
    }
    try {
      rows = readNodeRunningRuns(store, nodeId, wanted.map((workspace) => workspace.workspaceId));
      options.onRunningRows?.(rows);
    } catch {
      rows = [];
    } finally {
      store.close?.();
    }
  }

  const stopRequestFor = options.stopRequestFor ?? readStopRequestFor;
  for (const workspace of wanted) {
    const records = rows.filter((row) => row.workspaceId === workspace.workspaceId).map((row) => row.record)
      .filter((record) => record?.state === "running" && typeof record.runId === "string");
    const itemsByRef = new Map();
    for (const item of Array.isArray(workspace.items) ? workspace.items : []) {
      if (typeof item?.ref === "string" && typeof item?.dir === "string") itemsByRef.set(item.ref, item);
    }
    const lastActivityFor = async (run) => {
      const item = itemsByRef.get(run.itemRef);
      if (item == null || typeof readRun !== "function") return run.heartbeatAt ?? null;
      try {
        return (await readRun(item, run.runId)).heartbeatAt ?? null;
      } catch {
        return run.heartbeatAt ?? null;
      }
    };
    out.set(workspace.workspaceId, {
      runIds: records.map((record) => record.runId),
      loops: await loopEntriesFor(records, { workspaceId: workspace.workspaceId, stopRequestFor, lastActivityFor }),
    });
  }
  return out;
}

// ----------------------------------------------------- the sessions[] read ----

// The DEFAULT run set for the projection below — EMPTY, and that is a CONTRACT, not a
// convenience (milestone 48 / ADR-005 + ADR-008). With no set supplied every entry
// reports `workspaceHasRun: false`, so the wire's new key is behaviour-neutral: the
// launcher's own subsumption filter still decides what renders until milestone 48's
// story 02 moves that policy to the formatter. Module-private and never exported, so
// nothing can mutate the shared default.
const NO_WORKSPACES_WITH_RUNS = new Set();

// readLiveSessions(workspace, nodeId, options) — the LIVE session-record projection
// (m38/ADR-001/002; m48/ADR-005) that becomes the presence record's `sessions` array.
// Reads every session record for this node (mesh-session.mjs's own absence-tolerant
// read), filters to the LIVE ones through the SAME isSessionLive/isStale predicate the
// whole mesh shares (never a session-local staleness rule), and projects each
// surviving record down to EXACTLY the m48/ADR-005 FROZEN ORDERED SIX
// `{ sessionId, workspaceId, repo, assistant, lastPingAt, workspaceHasRun }` — a
// DERIVED read: it does not mutate a session record (mirrors readActiveRuns'
// read-only discipline for run records). `options.now`/`options.ttlSeconds` are the
// injected clock/TTL (the inject-the-clock discipline — no wall clock read here);
// `options.config` resolves the TTL via resolveSessionTtlSeconds when
// options.ttlSeconds is not itself supplied.
//
// THE ENTRY'S SHAPE (m48/ADR-005 — an INSERTION at the head and an APPEND at the
// tail, NEVER a reorder: the m38 four keep their relative order, m38/ADR-001's
// additive discipline applied one level down, from the record to the entry):
//   - `sessionId` LEADS because it is the key (mirroring the record's own nodeId-first
//     shape) and is read as `record.sessionId ?? null` — ALWAYS PRESENT, `null` for an
//     anonymous session (m48/ADR-001) AND for a pre-m48 record on disk that carries no
//     such key at all. That `?? null` is the line m48/ADR-002's "there is NO migration"
//     claim rests on: yesterday's record projects a well-formed anonymous entry rather
//     than an `undefined` that would serialise away.
//   - `workspaceHasRun` TRAILS as the derived policy-INPUT (m48/ADR-004): "at least one
//     run was running in this session's workspace when this record was assembled". It
//     names the OBSERVATION, never the decision — subsumption is a display RULE the
//     formatter applies, and a rule may be revised without a wire change. It is stamped
//     PER ENTRY (a node with a run in one workspace and a session in another is exactly
//     what a per-call flag gets wrong) from `options.workspacesWithRuns`, the injected
//     set the launcher alone can compute — and it never REMOVES a session: the stamp
//     describes a workspace.
//   - m48/ADR-009: this is the ONE home of the projection. The stamp lands HERE, never
//     inline in the launcher (the widest-out-degree file in src/), so the session
//     projection is not split across two modules.
// A set that is absent — or is not a Set at all — degrades to the EMPTY default, so an
// unstated run fact reads `false` (the same "an unstated fact never subsumes" rule
// m48/ADR-010 R3 fixes at the formatter) and a malformed option can never throw inside
// the presence path.
async function readLiveSessions(workspace, nodeId, options = {}) {
  const records = await readSessionRecordsForNode(workspace, nodeId);
  const nowMs = typeof options.now === "function" ? Date.parse(options.now()) : Date.parse(options.now ?? new Date().toISOString());
  const ttlSeconds = typeof options.ttlSeconds === "number" ? options.ttlSeconds : resolveSessionTtlSeconds(options.config);
  const ttlMs = ttlSeconds * 1000;
  const workspacesWithRuns = options.workspacesWithRuns instanceof Set ? options.workspacesWithRuns : NO_WORKSPACES_WITH_RUNS;
  const live = [];
  for (const record of records) {
    if (isSessionLive(record, nowMs, ttlMs)) {
      live.push({
        sessionId: record.sessionId ?? null,
        workspaceId: record.workspaceId,
        repo: record.repo,
        assistant: record.assistant,
        lastPingAt: record.lastPingAt,
        workspaceHasRun: workspacesWithRuns.has(record.workspaceId),
        // 50/ADR-008 decision 8, hop 2 of 4 — the SEVENTH key, APPENDED AT THE TAIL, which
        // is the shape m48/ADR-005 already declares for this projection ("an INSERTION at
        // the head and an APPEND at the tail, NEVER a reorder"). Strict `=== true`, so a
        // record written before this key existed projects `false` rather than `undefined`
        // — a projection that silently DROPPED the key is the whole failure mode here: the
        // browser would keep answering confidently from a field that never arrives, with
        // every test on both sides of the wire green.
        relaying: record.relaying === true,
        // 162/ADR-002 §1, hop 2 — the EIGHTH key, appended after `relaying`. `?? null` so a
        // record written before the key existed projects "no loop drives this", and a value is
        // carried as written: the pane's posture rule fails closed on anything but null.
        loopRunId: record.loopRunId ?? null,
      });
    }
  }
  return live;
}

// ------------------------------------------- resolving a node's registered workspaces ----

// resolveNodeWorkspaces(nodeId, options) — the ADR-003 aggregation seam:
// this node's registered workspaces, resolved from `global_node_workspaces WHERE
// node_id = ?` in the node's OWN local global store (the SAME AOF_GLOBAL_HOME the
// launcher already publishes into — the SAME table `localNodeWorkspaceMembership`,
// mesh-worker-execution.mjs, already reads for the worker's OWN repo-membership
// check). Each row's `workspace_id` is resolved to its `workDir`/`projectRoot` via
// `global_workspace_descriptors` (the store's own descriptor columns — no second
// enumeration strategy). FAILURE-ISOLATED (never a daemon crash):
//   - store unreachable → returns `{ ok:false, workspaces:[] }` (the caller degrades
//     to the launch-cwd workspace only);
//   - a workspace row with no matching descriptor, or whose workDir no longer
//     resolves on disk, is SKIPPED (absence-is-benign) — never thrown.
// `options.openStore` is the injected store opener (default
// openGlobalWorkProjectionStore); `options.globalWorkStoreOptions` threads the
// store's env/paths (the hermetic-test seam every other store caller in this
// codebase already exposes).
//
// FINDING F11 (aof:verify 38, BLOCKER) — the READ-side defensive half of the fix.
// A stored `work_dir` MUST NOT be `stat()`-ed as-is against the READER's
// process.cwd() — that is exactly the bug (a relative `"./wiki/work"` only
// "resolved" when the daemon happened to launch from that very repo; from any
// OTHER cwd — a packaged tray app's install dir — it resolved to nothing).
// Every candidate `work_dir` is resolved with `path.resolve(descriptor.project_root,
// descriptor.work_dir)` — against THAT ROW's OWN absolute `project_root`, never the
// caller's cwd. `path.resolve` is a no-op (beyond normalization) when `work_dir` is
// already absolute (the write-side fix's canonical output), so this is the SAME
// resolve either way: it makes a post-fix row correct AND tolerates a legacy row
// still holding the pre-fix raw relative string, with zero migration.
// `skipped` (a `{ workspaceId, workDir, reason }[]`) is the LOUD-skip diagnostic:
// a workspace whose resolved absolute work dir genuinely does not exist is skipped
// but SURFACED here — never a silent `continue` that lets a zero-workspace
// aggregation masquerade as a healthy "nothing to report".
async function resolveNodeWorkspaces(nodeId, options = {}) {
  const openStore = options.openStore ?? openGlobalWorkProjectionStore;
  const storeOptions = options.globalWorkStoreOptions ?? {};
  let store;
  try {
    store = await openStore({ ...storeOptions, paths: storeOptions.paths ?? globalMeshPaths(storeOptions) });
  } catch {
    return { ok: false, workspaces: [], skipped: [] };
  }
  try {
    const rows = store.db.prepare("SELECT workspace_id FROM global_node_workspaces WHERE node_id = ? ORDER BY workspace_id").all(nodeId);
    const workspaces = [];
    const skipped = [];
    for (const row of rows) {
      const descriptor = store.db.prepare(
        "SELECT workspace_id, project_root, work_dir FROM global_workspace_descriptors WHERE workspace_id = ?",
      ).get(row.workspace_id);
      if (descriptor == null || typeof descriptor.work_dir !== "string" || descriptor.work_dir.length === 0) {
        skipped.push({ workspaceId: row.workspace_id, workDir: null, reason: "no-descriptor" });
        continue;
      }
      const anchor = typeof descriptor.project_root === "string" && descriptor.project_root.length > 0
        ? descriptor.project_root
        // A row with no project_root is degraded data (the schema is NOT NULL, so
        // this is belt-and-suspenders); resolving against the raw value keeps an
        // already-absolute work_dir intact and never silently invents a cwd-relative
        // resolve for one that isn't.
        : descriptor.work_dir;
      const resolvedWorkDir = path.resolve(anchor, descriptor.work_dir);
      try {
        const stats = await stat(resolvedWorkDir);
        if (!stats.isDirectory()) {
          skipped.push({ workspaceId: descriptor.workspace_id, workDir: resolvedWorkDir, reason: "not-a-directory" });
          continue;
        }
      } catch {
        // descriptor's resolved absolute workDir genuinely doesn't exist on disk —
        // skip LOUDLY (recorded in `skipped`), never throw.
        skipped.push({ workspaceId: descriptor.workspace_id, workDir: resolvedWorkDir, reason: "workdir-missing" });
        continue;
      }
      workspaces.push({ workspaceId: descriptor.workspace_id, workDir: resolvedWorkDir, projectRoot: descriptor.project_root });
    }
    return { ok: true, workspaces, skipped };
  } catch {
    return { ok: false, workspaces: [], skipped: [] };
  } finally {
    store.close?.();
  }
}

// resolveWorkspaceProjectRoot(workspaceId, options) — milestone 38 / story 02
// (ADR-010 Gap A): resolves a `workspaceId` to its committed `project_root`, through
// the SAME `global_workspace_descriptors` table `resolveNodeWorkspaces` (above)
// already reads — never a second enumeration strategy. `mesh-launcher.mjs` calls
// THIS seam (rather than opening the global store itself) so it keeps ZERO direct
// SQLite-store dependency of its own (fitness `acd-global-publisher-single-seam`) —
// this module already owns that store access. FAILURE-ISOLATED: a store fault or an
// absent/blank row resolves to `null`, never a throw.
async function resolveWorkspaceProjectRoot(workspaceId, options = {}) {
  const openStore = options.openStore ?? openGlobalWorkProjectionStore;
  const storeOptions = options.globalWorkStoreOptions ?? {};
  let store;
  try {
    store = await openStore({ ...storeOptions, paths: storeOptions.paths ?? globalMeshPaths(storeOptions) });
  } catch {
    return null;
  }
  try {
    const row = store.db.prepare("SELECT project_root FROM global_workspace_descriptors WHERE workspace_id = ?").get(workspaceId);
    return row != null && typeof row.project_root === "string" && row.project_root.length > 0 ? row.project_root : null;
  } catch {
    return null;
  } finally {
    store.close?.();
  }
}

// resolveWorkspaceCloneUrl(workspaceId, options) — milestone 38 (ADR-010 Gap A,
// extended): the SIBLING of resolveWorkspaceProjectRoot above, same seam, same
// failure-isolation, reading the clone_url column a workspace's OWN
// `aof mesh repo publish` populates (global-node-registry.mjs). Closes the gap
// resolveCloneUrl (mesh-worker-execution.mjs) cannot: a worker's own launch
// workspace has no config.mesh.repo.cloneUrl for a DIFFERENT workspace it has
// never checked out — this reads the value the CONTROL node (which HAS it
// checked out) already published into the synced registry. null for an
// unpublished workspace or a store fault — never a throw, never a fabricated URL.
async function resolveWorkspaceCloneUrl(workspaceId, options = {}) {
  const openStore = options.openStore ?? openGlobalWorkProjectionStore;
  const storeOptions = options.globalWorkStoreOptions ?? {};
  let store;
  try {
    store = await openStore({ ...storeOptions, paths: storeOptions.paths ?? globalMeshPaths(storeOptions) });
  } catch {
    return null;
  }
  try {
    const row = store.db.prepare("SELECT clone_url FROM global_workspace_descriptors WHERE workspace_id = ?").get(workspaceId);
    return row != null && typeof row.clone_url === "string" && row.clone_url.length > 0 ? row.clone_url : null;
  } catch {
    return null;
  } finally {
    store.close?.();
  }
}

// ------------------------------------------------- the record assembly ----

// Assemble THIS node's presence record — the FROZEN schema, EXACTLY these FIVE keys
// in this order (milestone 38 / ADR-001, evolving the m23 four-key freeze): { nodeId,
// heartbeatAt, activeRuns, sessions, aofVersion }. `sessions` is inserted BEFORE the
// trailing `aofVersion` provenance string (ADR-001's "group the run/session liveness
// pair together") — the m23 four keys keep their RELATIVE order, so a no-session
// record's nodeId/heartbeatAt/activeRuns/aofVersion values stay byte-identical to an
// m23 record (acd-session-presence-additive). ABSENT-IS-BENIGN: `sessions` defaults
// to `[]` when the caller supplies none — the key is ALWAYS present (never omitted),
// so the shape is stable and every pre-38 call site (mesh:heartbeat, which does not
// yet read session records) keeps emitting a valid, five-key record with an empty
// sessions array. nodeId is the SAME stable id the node record carries (read it,
// never re-derived here); heartbeatAt is the injected/wall-clock ISO-8601 UTC-Z
// instant; activeRuns is the run-record read; sessions is the derived LIVE
// session-record projection (ADR-002, each entry the m48/ADR-005 frozen ordered six
// `{ sessionId, workspaceId, repo, assistant, lastPingAt, workspaceHasRun }` —
// presence reads-but-never-mutates session state, exactly as activeRuns
// reads-but-never-mutates run state); aofVersion is the provenance string.
// A PURE projection of its inputs — the same inputs yield a content-equivalent record
// (rebuildability), so it is never a second authority.
// milestone 130 / story 03 (ADR-005 §1) — `loops` is the SEVENTH additive key, emitted LAST
// and ONLY when non-empty: the `buildId` discipline, chosen over the `sessions` one because
// eleven suites deep-equal this record's key list and an always-present key would re-pin every
// one of them for no reader's benefit. Every reader treats an absent key as `[]`. A non-array
// is not a loops list and is dropped, as a blank buildId is.
function assemblePresenceRecord({ nodeId, heartbeatAt, activeRuns, sessions, aofVersion, buildId, loops }) {
  return {
    nodeId,
    heartbeatAt,
    activeRuns,
    sessions: sessions ?? [],
    aofVersion,
    // m42 wave (c) / TECH_DEBT item 1 — the SIXTH additive key: which BUILD this
    // node is running (build-info.mjs's stamp), so a stale remote build is visible
    // in mesh:status/the fleet instead of inferred by SSH. Additive-only, absent
    // omitted as null-tolerant "": a pre-stamp node reads "" like aofVersion's own
    // absent discipline. Survives the fabric-liveness merge by construction (F23's
    // fix: liveness spreads the record; it no longer whitelists keys).
    ...(typeof buildId === "string" && buildId.length > 0 ? { buildId } : {}),
    ...(Array.isArray(loops) && loops.length > 0 ? { loops } : {}),
  };
}

// Publish a node's presence record as exactly ONE global presence/<id>.json,
// written atomically (writeText temp+rename, 19/R2). Persisted OPAQUE / AS-IS — pretty
// JSON, no normalization — so a read-back is byte-equivalent (mirroring
// publishNodeRecord). The mkdir is belt-and-braces (writeText also mkdir's its
// dirname) and joins the presence/ seam under meshDir — the only directory write site,
// joining the partition seam (the write-scope guard, fitness #3).
async function publishPresenceRecord(workspace, id, record) {
  await mkdir(path.join(meshDir(workspace), "presence"), { recursive: true });
  await writeText(presenceRecordPath(workspace, id), JSON.stringify(record, null, 2));
}

// ------------------------------------------------------ the daemon cost snapshot ----

// 167/ADR-001 — each daemon's cost snapshot, `<meshDir>/cost/<nodeId>.<daemon>.json`, written
// atomically every 15 s and once at a clean stop. It rides this module because this module owns
// the writes under meshDir (the write-scope seam), and it is NOT the presence record: only `serve`
// writes presence, presence replicates to peers, and counters do not belong on the mesh wire.
// A mesh root that does not exist is not created here (the presence publish creates it): a stop
// racing a removed home must not resurrect it, so the snapshot is skipped and `false` returned.
const COST_SNAPSHOT_DAEMONS = ["serve", "ui"];
const costSnapshotName = (nodeId, daemon) => `${nodeId}.${daemon}.json`;

async function publishCostSnapshot(workspace, nodeId, daemon, snapshot) {
  if (typeof nodeId !== "string" || nodeId.length === 0 || !COST_SNAPSHOT_DAEMONS.includes(daemon)) return false;
  try {
    await mkdir(path.join(meshDir(workspace), "cost"));
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    if (error?.code !== "EEXIST") throw error;
  }
  await writeText(path.join(meshDir(workspace), "cost", costSnapshotName(nodeId, daemon)), JSON.stringify(snapshot, null, 2));
  return true;
}

// readCostSnapshots(workspace, nodeId) → the parsed snapshots this node's daemons wrote, in daemon
// order. Absence-tolerant: a daemon that never wrote, or a torn file, is simply not listed.
async function readCostSnapshots(workspace, nodeId) {
  if (typeof nodeId !== "string" || nodeId.length === 0) return [];
  const snapshots = [];
  for (const daemon of COST_SNAPSHOT_DAEMONS) {
    try {
      snapshots.push(JSON.parse(await readFile(path.join(meshDir(workspace), "cost", costSnapshotName(nodeId, daemon)), "utf8")));
    } catch {
      continue;
    }
  }
  return snapshots;
}

// ------------------------------------------------------ absence-tolerant read ----

// Read ONE presence record by node id, parsed off disk. Absence-tolerant: a node id
// with no presence record (ENOENT, or any read miss) reads as null — a node that has
// never beat (or a peer not yet synced) is NOT an error, NEVER a thrown error (the
// run-store / mesh-store ENOENT→null discipline). A read mutates nothing.
async function readPresenceRecord(workspace, id) {
  try {
    return JSON.parse(await readFile(presenceRecordPath(workspace, id), "utf8"));
  } catch {
    return null;
  }
}

// Read every published presence record under presence/, parsed. Absence-tolerant: no
// presence/ dir ⇒ [] (the same absence-is-benign discipline). A torn/unparseable file
// is skipped rather than blinding the whole list — the records are derived/rebuildable.
// (mesh:status consumes this.) A read mutates nothing.
async function readPresenceRecords(workspace) {
  let entries = [];
  try {
    entries = await readdir(path.join(meshDir(workspace), "presence"));
  } catch {
    return [];
  }
  const records = [];
  for (const name of entries) {
    if (!name.endsWith(".json")) continue;
    try {
      records.push(JSON.parse(await readFile(path.join(meshDir(workspace), "presence", name), "utf8")));
    } catch {
      continue;
    }
  }
  return records;
}

// --------------------------------------- the read-side liveness merge ----

// mergePresence(diskPresence, cachedPresence) → the FRESHEST of the two presence records
// (milestone 23 / story 02 / ADR-003). mesh:status reconciles the persisted global
// record with the optional fast-path cache through ONE render. A cache entry only wins
// while it is STRICTLY newer than disk; equal or older cached data reconciles to the
// persisted bytes so the cache never becomes a second system of record.
// This is a PURE projection over its two inputs — no fs, no clock.
function mergePresence(diskPresence, cachedPresence) {
  if (diskPresence == null) return cachedPresence ?? null;
  if (cachedPresence == null) return diskPresence;
  const diskMs = Date.parse(diskPresence.heartbeatAt);
  const cachedMs = Date.parse(cachedPresence.heartbeatAt);
  // The cache wins ONLY when it is strictly newer than the persisted record; an equal or
  // unparseable-cache heartbeat reconciles to the durable disk bytes.
  if (Number.isFinite(cachedMs) && (!Number.isFinite(diskMs) || cachedMs > diskMs)) {
    return cachedPresence;
  }
  return diskPresence;
}

// ------------------------------------------- fabric reachability (milestone 33) ----

// resolvePeerReachability(online, dialAddress, options) → "reachable" | "unreachable
// (check shields-up/ACL)" | "offline" (milestone 33 / story 01, ADR-002.3). `Online`
// (resolvePeers' fast pre-filter, src/mesh/fabric.mjs) is necessary-but-not-sufficient
// for dialable (RESEARCH §5) — a connect attempt against the peer's dialAddress is
// GROUND TRUTH:
//   - online:false      ⇒ "offline" — NO dial is attempted (an offline peer is not
//                          worth a connect probe; RESEARCH §5's silent shields-up/ACL
//                          failure only matters for a peer the fabric reports up).
//   - online:true, dial resolves  ⇒ "reachable".
//   - online:true, dial rejects   ⇒ "unreachable (check shields-up/ACL)" — a HANDLED,
//                          DISTINCT outcome (shields-up / ACL-deny / a peer that
//                          dropped between snapshot and dial, RESEARCH §5), NEVER a
//                          crash — the dial's rejection is caught here, not propagated.
// THE INJECTED DIALER (the createRelayClient.connect() precedent, mesh-relay-
// client.mjs:121-214): `options.dial` is a `(dialAddress) => Promise<void>` closure a
// test scripts to resolve/reject; production has no default (task 05's @manual soak
// exercises a real socket probe) — an absent dialer with online:true is treated as
// "reachable" is NOT assumed; callers that care about a real dial MUST inject one.
// (review Fix 3): with NO injected dialer, "reachable" is NEVER returned — the code
// must not silently ASSUME a probe that never ran. An online peer with no dialer
// resolves to "online (undialed)", an honest distinct outcome from BOTH "reachable"
// (a dialer actually resolved) and "unreachable (check shields-up/ACL)" (a dialer
// actually rejected) — a caller that never injects a dialer sees exactly what it did:
// no dial was attempted, so nothing beyond Online is known.
async function resolvePeerReachability(online, dialAddress, options = {}) {
  if (online !== true) return "offline";
  const dial = typeof options?.dial === "function" ? options.dial : null;
  if (dial == null) return "online (undialed)";
  try {
    await dial(dialAddress);
    return "reachable";
  } catch {
    return "unreachable (check shields-up/ACL)";
  }
}

// ----------------------------------------------------- node staleness ----

// A node is STALE when now − heartbeatAt > threshold — the EXACT milestone-20 isStale
// shape (strict `>`, UTC-Z Date.parse) applied to the presence record's heartbeatAt
// (ADR-002 — the genuine 23 → 20 seam; isStale is IMPORTED from run-store, not
// re-derived, so the run layer and the node layer share ONE definition). A node AT the
// threshold (age == threshold) is STILL LIVE (60 > 60 is false). `nowMs` and
// `thresholdMs` are the caller's resolved milliseconds; the presence record is shaped
// { heartbeatAt } so isStale's `heartbeatAt ?? updatedAt` fallback resolves to
// heartbeatAt. PURE over its inputs (the 22/R2 inject-the-clock discipline) — never
// wall-clock.
function isNodeStale(presence, nowMs, thresholdMs) {
  return isStale(presence, nowMs, thresholdMs);
}

// Resolve the node-staleness threshold (in SECONDS) from config, falling back to the
// DOCUMENTED default (ADR-002). Read off config.mesh?.presence?.stalenessSeconds via
// the raw optional-chain idiom (NOT config-editor.mjs — its whitelist would drop an
// unknown mesh block on rewrite, the m22 story-01 lesson). An absent / non-number /
// non-finite / negative / null value falls back to DEFAULT_PRESENCE_STALENESS_SECONDS
// — the single documented source. Zero is a valid (if aggressive) threshold and is
// honoured; only a meaningless value falls back.
function resolveStalenessSeconds(config) {
  const configured = config?.mesh?.presence?.stalenessSeconds;
  if (typeof configured === "number" && Number.isFinite(configured) && configured >= 0) {
    return configured;
  }
  return DEFAULT_PRESENCE_STALENESS_SECONDS;
}

return { DEFAULT_PRESENCE_STALENESS_SECONDS, readActiveRuns, readActiveLoops, readStoreActivity, readLiveSessions, resolveNodeWorkspaces, resolveWorkspaceProjectRoot, resolveWorkspaceCloneUrl, assemblePresenceRecord, publishPresenceRecord, publishCostSnapshot, readCostSnapshots, readPresenceRecord, readPresenceRecords, mergePresence, resolvePeerReachability, isNodeStale, resolveStalenessSeconds };
}
