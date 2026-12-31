import { readWorkItemView } from "@aof/work/store/work-item-store";
import { decideSupervisedDeclarations } from "@aof/work-loop/engine";
import { heartbeatFromConfig, scheduleToCloseFromConfig } from "@aof/contracts/loop-bounds";
import { argvFor } from "@aof/work-loop/argv";


const RUN_READS_AT_ONCE = 16;

// Core supplies configured services and deferred application loaders. Construction is inert.
export function createSupervisedDeclarations({ resolveNodeWorkspaces, isRunning, isStale, readRuns, retryReadiness, resolveAttemptCeiling, listItems, loadWorkspace, STOP_STATES, loopResumesDir, loopStopsDir, readResumeRequest, readStopRequest, loopStartsDir, readStartRequests, resolveWorkspaceId, loadCommandRegistry }) {
// THE DECLARATIONS PRODUCER (126/02, ADR-005 §2, §5-§8) — which declarations should be running on
// this node now, composed into rows a supervisor can act on.
//
// WHY IT IS ITS OWN MODULE, rather than sitting in `src/commands/mesh/identity.mjs` where it began.
// Two delivered controls put it here, and both are about cost rather than taste:
//
//   · `72/FF-7205` (`acd-session-verb-boots-no-registry`) forbids a dynamic import of the command
//     registry in the session module OR ANYTHING ITS STATIC CLOSURE REACHES — "a lazy path that
//     awaits the registry on the session hot path costs the same 88 modules as a static one, and
//     satisfies a closure walk while doing it". `identity.mjs` is in that closure. This module is
//     reached only through a dynamic import from inside the `--declarations` branch, so it is in
//     no static closure and the registry read it performs is paid for only when asked for.
//   · `69/FF-6901` / `53/FF-5310` (`acd-loop-cap-single-home`) hold `work.loop.maxAttempts`
//     to four resolution sites. A fifth is a second home for the bound whether or not it supplies
//     a default, so the ceiling is read through `resolveAttemptCeiling` — an ADMITTED resolver —
//     rather than re-derived here.
//
// The split is also the honest one on its own terms: which loops should be running is not a fact
// about node identity, and `mesh:status` carries the answer because 36/ADR-004 §2 gives the
// supervisor exactly one data command — not because this belongs to that command's module.
//
// DISK IS THE AUTHORITY for a local run: TECH_DEBT item 19 measures a cached row that read
// `running` for two days after its run finished, so the records come from `readRuns` and no
// cached-row reader is consulted.

// THE HONOURED MARKS (130/ADR-004 §4-§5) — the `loopRunId`s among the candidates whose stop
// request the loop has honoured (or the verb marked honoured at once, for a loop that was not
// live), read through the one module that owns the request's home and handed to the engine as
// its ADDITIVE `stopped` set. One read per distinct declaration id across every member — the
// candidates are the ids the run records carry, and a member whose config could not be read is
// read for its marks all the same. A `requested` mark is not collected: a draining loop keeps its
// row. A mark that cannot be read (a corrupt file — one degrade event, the module's own) or an id
// the module refuses as a filename drops nothing.
function declarationIds(workspaces) {
  const candidates = new Set();
  for (const workspace of workspaces) {
    for (const item of workspace.items) {
      for (const run of item.runs) {
        const loopRunId = run?.brief?.loop?.loopRunId;
        if (typeof loopRunId === "string" && loopRunId.length > 0) candidates.add(loopRunId);
      }
    }
  }
  return candidates;
}

async function honouredStops(workspaces) {
  const candidates = declarationIds(workspaces);
  const stopped = new Set();
  const dir = loopStopsDir();
  for (const loopRunId of candidates) {
    let request = null;
    try {
      request = await readStopRequest(dir, loopRunId);
    } catch {
      request = null;
    }
    if (request?.state === STOP_STATES.honoured) stopped.add(loopRunId);
  }
  return stopped;
}

// THE HANDED-BACK LOOPS (131/ADR-009 §6) — the `loopRunId`s among the candidates an operator handed
// back to the supervisor (`work:loop --hand-off`, `/loop resume`), read through the same module and
// handed to the engine as its ADDITIVE `resumeRequested` set. A request that cannot be read (one
// degrade event, the module's own) or an id it refuses as a filename hands nothing back.
async function handedBackLoops(workspaces) {
  const requested = new Set();
  const dir = loopResumesDir();
  for (const loopRunId of declarationIds(workspaces)) {
    let request = null;
    try {
      request = await readResumeRequest(dir, loopRunId);
    } catch {
      request = null;
    }
    if (request != null) requested.add(loopRunId);
  }
  return requested;
}

// THE START REQUESTS (191/ADR-005 §3) — every request standing for a member workspace, read through
// the same module, and handed to the engine as its ADDITIVE `startRequested` list. A member with no
// workspace id has no request a start could have named; a read that fails (one degrade event, the
// module's own) starts nothing.
async function startRequestsFor(workspaces) {
  const requested = [];
  const dir = loopStartsDir();
  for (const workspace of workspaces) {
    if (typeof workspace.workspaceId !== "string" || workspace.workspaceId.length === 0) continue;
    let records = [];
    try {
      records = await readStartRequests(dir, { workspaceId: workspace.workspaceId });
    } catch {
      records = [];
    }
    for (const record of records) requested.push({ workspaceId: record.workspaceId, scope: record.scope, level: record.level ?? null });
  }
  return requested;
}

async function supervisedDeclarations(ws, localId, nowIso, ctx) {
  const resolved = await resolveNodeWorkspaces(localId, {
    globalWorkStoreOptions: ctx?.globalWorkStoreOptions ?? {},
  });
  // `ok: false` means the resolver could not answer AT ALL — the projection store would not open,
  // or the query threw — and it returns empty workspaces AND empty skips in that case. That is
  // exactly why it must not degrade into the standalone fallback: dressing a resolver that did not
  // answer as a node with one workspace would report this node's own tree as the fleet's whole
  // truth.
  if (resolved.ok !== true) {
    return Object.freeze({ ok: false, rows: Object.freeze([]), skipped: Object.freeze([]) });
  }

  // A resolver that ANSWERED with no members is a standalone node, and its one workspace is the
  // calling command's own. `skipped` is carried verbatim either way, so a workspace that could not
  // be resolved is never readable as an empty node.
  const members = resolved.workspaces.length > 0
    ? resolved.workspaces
    // Its id through the ONE precedence (191/F-14), the id `handOffStart` names in a start request: a
    // raw read of the pinned key left an unpinned standalone workspace with no id, and its start
    // request unread.
    : [{ workspaceId: resolveWorkspaceId(ws), workDir: ws.workDir, projectRoot: ws.projectRoot }];

  // A daemon that asks again and again brings its run memory (`node-status.mjs`); a one-shot command
  // reads every record, as it always has.
  const runMemory = ctx?.runMemory ?? null;
  runMemory?.retain(members.map((member) => member.workDir));

  const workspaces = [];
  for (const member of members) {
    const memberWorkspace = member.projectRoot === ws.projectRoot ? ws : await loadWorkspace(member.projectRoot ?? member.workDir);
    const selected = memberWorkspace.workDir === member.workDir ? memberWorkspace : { ...memberWorkspace, workDir: member.workDir };
    const list = async () => listItems(member.workDir, { view: await readWorkItemView(selected) });
    const listed = await (runMemory ? runMemory.list(selected, list) : list());
    const items = [];
    // A few at a time: one after another, thousands of small reads spend their time waiting.
    for (let from = 0; from < listed.length; from += RUN_READS_AT_ONCE) {
      items.push(...await Promise.all(listed.slice(from, from + RUN_READS_AT_ONCE).map(async (item) => (
        { ref: item.ref, runs: await (runMemory ? runMemory.readRuns(member.workDir, item) : readRuns(item)) }
      ))));
    }
    // EACH MEMBER'S OWN COMPUTE CEILING (2026-09-11) — a declaration is measured for relaunch
    // against `scheduleToClose` from the config of the workspace it lives in, which is the config
    // its resumed loop actually runs against. Reading only the supervising node's ceiling made a
    // node whose own config raised the ceiling relaunch a MEMBER workspace's already-exhausted
    // lineage every poll, each relaunch halting in under a second on the member's own lower
    // ceiling — an infinite deadline-exhausted storm (measured on aof-test-repo, whose 2h ceiling
    // the node's raised 12h masked). Best-effort: a member whose config cannot be read carries no
    // ceiling and the engine falls back to the node's, exactly as before.
    let ceilingMs = null;
    try {
      const memberWs = memberWorkspace;
      if (memberWs != null) ceilingMs = scheduleToCloseFromConfig(memberWs);
    } catch {
      ceilingMs = null;
    }
    workspaces.push({ workspaceId: member.workspaceId, projectRoot: member.projectRoot, items, ...(ceilingMs == null ? {} : { ceilingMs }) });
  }

  const { rows, starts } = decideSupervisedDeclarations({
    workspaces,
    maxAttempts: resolveAttemptCeiling(ws.config),
    ceilingMs: scheduleToCloseFromConfig(ws),
    stalenessMs: heartbeatFromConfig(ws),
    now: nowIso,
    isRunning,
    isStale,
    retryReadiness,
    // The honoured stop marks, so a loop the operator stopped yields no row and nothing relaunches
    // it until `--resume` clears the mark (130/ADR-004 §4-§5). Read here, the disk-reading half;
    // the engine only takes the set.
    stopped: await honouredStops(workspaces),
    // The hand-backs, so a halted supervised loop the operator asked for again is listed and
    // relaunched with --resume, which clears the request (131/ADR-009 §6).
    resumeRequested: await handedBackLoops(workspaces),
    // The start requests, so a scope that never ran is started fresh and supervised (191/ADR-005 §3).
    startRequested: await startRequestsFor(workspaces),
  });

  // The route is read off `work:loop`'s own registration through a DEFERRED import — 63/ADR-001's
  // rule, and the reason the leaf takes the route as a parameter: the argv's leading tokens ARE
  // the command the registry answers for. Being reachable only through this module's own dynamic
  // import, the registry is loaded when an operator asks for declarations and at no other time.
  // 229/05 (ADR-006 §4) — the relaunch goes through the lifecycle verbs: a halted supervised start is resumed with
  // `aof work resume <scope>`, and a requested scope is begun with `aof work start <scope> --supervised`. The request
  // files on disk keep their shape, so a request written before the change is relaunched the same way.
  const { getCommand } = await loadCommandRegistry();
  const resumeRoute = getCommand("work:resume")?.cli?.route ?? [];
  const startRoute = getCommand("work:start")?.cli?.route ?? [];

  return Object.freeze({
    ok: true,
    rows: Object.freeze(rows.map((row) => Object.freeze({
      id: row.loopRunId,
      label: `loop ${row.scope}`,
      // A supervised relaunch is always a RESUME: the declaration it is relaunching already
      // exists, and a fresh one would reset the total budget and make a bounded loop unbounded
      // (`SPEC §Scope` refuses that by name).
      argv: argvFor(resumeRoute, { scope: row.scope }),
      // Without this a login-autostarted supervisor spawns from `C:\WINDOWS\system32` —
      // TECH_DEBT item 4's measured shape, and workspace identity is still partly cwd-derived.
      cwd: row.projectRoot,
      scope: row.scope,
      level: row.level,
      cap: row.cap,
    })).concat(starts.map((start) => Object.freeze({
      id: `start:${start.workspaceId}:${start.scope}`,
      label: `loop ${start.scope}`,
      // A start row STARTS a new supervised loop and never resumes one (191/ADR-005 §3, FF-19105):
      // no declaration exists yet to resume, and the launch it makes clears the request.
      argv: argvFor(startRoute, { scope: start.scope, level: start.level }, { supervised: true }),
      cwd: start.projectRoot,
      scope: start.scope,
      level: start.level,
      cap: null,
    })))),
    skipped: Object.freeze(resolved.skipped),
  });
}

return { supervisedDeclarations };
}
