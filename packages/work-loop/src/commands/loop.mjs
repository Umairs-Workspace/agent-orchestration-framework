// work:loop — the code-owned loop shell (milestone 53 / story 02).
//
// The registered command is deliberately a read-only probe. The foreground
// body rides the generic launcher seam and owns only command-edge concerns:
// invoking registered reads/drivers, run transitions, signals and rendering.
// Every decision about scope, level, phase, gate, stops and retry refusals stays
// in the pure src/work/loop.mjs engine.
//
// WHY IT IS REGISTERED — the comment that stood above this module's entry in `src/command-core.mjs`,
// moved here unedited (119/02, FF-11908: the registry cites, it does not explain).
//
//   milestone 53 / story 02 — launcher probe/body plus the executor family.
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import {
  LOOP_STOPS,
  buildLoopDeclaration,
  decideLoop,
  decideLoopProgress,
  decideScheduleToClose,
  decideReviewGate,
  // milestone 124 / story 01 (ADR-005 §2) — the cycle-cap decision, and the walk's own
  // "nothing left to offer". Both live in the engine, which is why this module no longer
  // spells `cap-exhausted` anywhere: the shell consults, it does not decide.
  actShape, stateFor,
  decideCycleCapExhaustion,
  decideReadySetExhausted,
  loopPlanRef,
  // milestone 126 / story 00 (ADR-001, AMENDED) — the ONE `retryOf` walk lives in the engine;
  // this shell keeps no traversal and no clock arithmetic. The summer is reached through
  // `budgetElapsedMs` in `src/loop/cycle.mjs`, the one home of every deadline site's arithmetic.
  isReviewBlockerClaim,
  loopScopeIncludes,
  mapStoreRefusal,
  readLoopDeclaration,
  readLoopDeclarationRun,
  resolveLoopBound,
  resolveLoopLevel,
  resolveLoopLevelGate,
  decideLoopScope,
  resolveLoopResume,
  declaredCodeReview,
} from "../engine.mjs";
import { PHASE_LOOPS, SHELL_LOOP_ID, phaseLoop } from "../phase-loops.mjs";
import { MEMBER_RESULT_ENV, writeMemberResult } from "../child-drive.mjs";
import { PLAN_STEP_NAMES, decisionReviewLine, benchmarkRefusal, createPlanFacts, buildLenses, checkDirectPlan } from "../plan-steps.mjs";
import {
  MAX_REVIEW_ROUNDS,
  benchmarkFromConfig,
  buildNoProgressRoundsFromConfig,
  REFINE_FIRST_CONCURRENCY,
  heartbeatFromConfig,
  loopConcurrencyFromConfig,
  loopDispatchConcurrencyFromConfig,
  LOOP_REFINE_SPELLINGS,
  loopRefineFromConfig,
  resolveLoopRefine,
  loopRepairFromConfig,
  maxAttemptsFromConfig,
  progressMaxResetsFromConfig,
  reviewRoundsFromConfig,
  scheduleToCloseFromConfig,
  startToCloseFromConfig,
  startupGraceFromConfig,
} from "@aof/contracts/loop-bounds";

// milestone 54 / story 02 — the doctor rung's admitted set is DERIVED from 66's frozen code
// array (54/ADR-007 §2d), never restated beside it. This is a pure DATA import of a frozen
// vocabulary; the lane itself stays where it is and gains nothing (FF-5407 holds the reverse
// direction — the lane must never reach the grade).

// 129/04 (ADR-008 §3) — THE LADDER IS A SUBTRACTION FROM THIS SHELL. The grade helpers, the
// fix transport, the drive/settle/row trio, the retry ladder and the post-drive block all live
// in `src/loop/cycle.mjs` now, parameterised by the workspace they grade in; this shell calls
// `settleStoryCycle` with the primary and `crossToVerify: true`, and the wave (`src/loop/wave.mjs`)
// calls it per lane. Every symbol a suite reached through this module is RE-EXPORTED below, so
// no importer moves. The grade VOCABULARIES (`GRADE_CODES`, FF-5409's never-from-a-message-match
// rule) ride the same move: the one consumer of `ADVISORY_CODES`/`GRADE_VERDICTS` is the ladder.

import { readParkedBlockers, waitsOnlyOnParked } from "../ask.mjs";
import { commandError } from "@aof/contracts/error";
import { assertNoRenamedConfigKeys } from "@aof/contracts/legacy-run-values";
import { createRuntimeInvocation, decodeExecutionHandoff, phaseRetryKey, compatiblePhaseRetry, autoApproveRefusal, noteApprovalRemedy, notePermissionHalt, permissionHaltLine } from "./runtime-invocation.mjs";
// 54/03 review finding D3 — "was a rubric DECLARED" is `work:grade`'s own predicate, and it
// is read here rather than re-derived, so a declared-but-unrunnable grade cannot be mistaken
// for an unconfigured repository at the one door that tells them apart.

// 129/04 (ADR-002 §2, ADR-008 §4) — the REFINE-end commit goes through the ONE commit verb in its
// home; the BUILD phase and the resume reconciliation are the wave module's.

// 2026-09-11 — the loop's exit-reason recorder; installed only at the launch seam below.

// 130/02 (ADR-002, ADR-003) — THE STOP. `--stop` rides `run` through the ONE verb core below the
// command layer; the shell reads the ONE interrupt source (`ctx.stopSource ?? createStopSource`)
// instead of a `process.once` flag, and every write to the request goes through
// `stop-request.mjs`'s exports — this module spells no path under the aof home and calls no fs.

// Core supplies application services; creating this interface starts no work.
export function createLoopShell({
  checkDecisions, coordinateDecision,
  work,
  progress,
  doctor,
  cycle,
  sessions,
  items,
  gradeCommand,
  placement,
  runs,
  transitions,
  diagnostics,
  worktrees,
  wave,
  childDrive,
  asks,
  loopDiagnostics,
  notifications,
  stops,
  stopRequests,
  snapshots = {},
  trust = null,
  plans = null, // 229/ADR-001 §6 — `{ readPlan }` from the plan store; none means every item runs its default plan.
  invoke
}) {
  const { loadWorkspace } = work;
  const { decideBuildProgress, evaluateProgressPolicy, readProgressSamples } = progress;
  const { CONTROL_FINDING_CODES } = doctor;
  const { LOOP_FIX_TRANSPORT_KEYS, accumulatedRecord, admitResumeBuildRun, applyGradeBaseline, boardConflictHalt, budgetElapsedMs, drivePhase, drivenRow, failingCountFromGrade, fixTransport, gradeFindings, gradeRoute, gradeStopCode, gradeStopProducer, gradeSummary, measureGradeBaseline, mergeGateFindings, progressReportFacts, readGradeBaseline, recordBuildProgress, retryUntilTerminal, runBrief, settleDriven, settleItemSteps, settleResumedReview, settleStoryCycle, transitionOptionsFor, reenterPrimaryAsks, repairLaneHalt } = cycle;
  const { resolveSessionTable, SESSION_PHASES, sessionTableLine, codeReviewLine } = sessions;
  const planFacts = createPlanFacts({ readPlan: plans?.readPlan ?? null });
  const { requestedSessions, requestedRuntimeSessions, resolveRuntimeInvocation } = createRuntimeInvocation(sessions);
  const { resolveItemExact } = items;
  const { declaredRubric, usableCommand } = gradeCommand;
  const { meshNodeIdOf, resolveWorkspaceId } = placement;
  const { readRuns, staleRunningRuns } = runs;
  const { transitionRunComplete, transitionRunStart, transitionStaleRunsReclaimed } = transitions;
  const { reportDegrade } = diagnostics;
  const { commitWorktreeChanges, recordCommitTip, resolveExec } = worktrees;
  const { reconcileLanes, runWaveBuild } = wave;
  // 222/02 — the one producer of the worktree key (FF-19004), for the build baseline.
  const { treeKey } = snapshots;
  const { spawnLaneDrive, withDriveStatus = (spawn) => spawn } = childDrive;
  const { askBlockLines, askContext, askEnvFor, awaitAnswer, isParkedHalt, parkedHalt } = asks;
  const { installLoopDiagnostics, loopDiagLogDir, loopDiagScopeTag, readLastLoopDiagEvent } = loopDiagnostics;
  const { buildNotifyEnvelope, notify } = notifications;
  // 229/05 — the stop and the hand-offs left this shell for the lifecycle verbs; the shell keeps what a run reads.
  const { hostBootedAtMs, leftRunningLines, ownerHorizonFor } = stops;
  const { clearResumeRequest, clearStopRequest, createStopSource, loopResumesDir, loopStartsDir, loopStopsDir, markStopHonoured, readStopRequest, spendStartRequest, stopRequestPath } = stopRequests;
  if (typeof invoke !== "function") throw new TypeError("createLoopShell: invoke is required");

  const DEFAULT_LEVEL = "L2";
  const execFileAsync = promisify(execFile);

  // The silent report collector (m42 wave (d) d1's `NO_PRINT`): a core that nobody
  // injected a printer into says nothing. Its caller supplies the real one.
  const NO_PRINT = () => {};

  async function gitOutput(cwd, args, { env = process.env } = {}) {
    const { stdout } = await execFileAsync("git", args, { cwd, env, timeout: 10_000, windowsHide: true, encoding: "utf8" });
    return stdout;
  }

  // Snapshot the complete visible worktree — staged, unstaged and untracked content — so the
  // later review diff contains only content introduced by the build. 222/02: the tree comes from
  // the ONE producer of the worktree key (`treeKey`, FF-19004), the same snapshot the review drive
  // takes. If it cannot be made, attribution is not reliable and the caller omits the diff rather
  // than charging ambient operator changes to the build.
  async function readBuildBaseline(cwd) {
    try {
      const head = String(await gitOutput(cwd, ["rev-parse", "--verify", "HEAD"]) ?? "");
      const keyed = /^[0-9a-f]{40,64}$/iu.test(head.trim()) ? await treeKey({ projectRoot: cwd }) : null;
      return keyed?.ok === true ? { tree: keyed.key, commit: head.trim() } : null;
    } catch (error) {
      reportDegrade("loop-change-baseline-unavailable", error);
      return null;
    }
  }

  // Scope review context between the complete worktree snapshots immediately before
  // and after this particular continue/build. A resumed process cannot reconstruct the
  // initial tree without a stored baseline, so an absent baseline omits the diff.
  async function readChangeUnderReview(cwd, baseline) {
    const baselineTree = typeof baseline === "string" ? baseline : baseline?.tree;
    if (typeof baselineTree !== "string" || baselineTree.length === 0) return "";
    try {
      const current = await readBuildBaseline(cwd);
      if (current?.tree == null) return "";
      const diff = await gitOutput(cwd, ["diff", "--no-ext-diff", baselineTree, current.tree, "--"]);
      return typeof diff === "string" ? diff.trim() : "";
    } catch (error) {
      reportDegrade("loop-change-context-unavailable", error);
      return "";
    }
  }

  // Deferred by design: command-core imports this module to register work:loop,
  // so a static import back into command-core would close the registry ring.
  async function invokeRegistered(id, input, ctx) {
    // 129/04 — `ctx.invokeRegistered` is the loop family's ONE injectable invoke seam (the ladder
    // and the wave honour it too), so a suite scripting a registered answer for a lane sees the
    // gate ladder's rungs through the same door. Absent, the registry answers as it always has.
    if (typeof ctx?.invokeRegistered === "function") return await ctx.invokeRegistered(id, input, ctx);
    // The application supplies the shared registry invocation.
    return await invoke(id, input, ctx);
  }

  function reviewClaimsFor(input, ref, completedRounds) {
    // Claims are explicit review evidence keyed to the measured gate. Never mine
    // the validator's path/problem prose for one.
    const rows = Array.isArray(input?.reviewClaims) ? input.reviewClaims : [];
    const row = rows.find((candidate) => candidate?.ref === ref && candidate?.completedRounds === completedRounds);
    if (row == null) return undefined;
    const candidates = [
      ...(Array.isArray(row.claims) ? row.claims : []),
      ...(Object.prototype.hasOwnProperty.call(row, "claim") ? [row.claim] : []),
    ];
    const seen = new Set();
    return candidates.filter((claim) => {
      if (!isReviewBlockerClaim(claim)) return false;
      const key = `${claim.class}\0${claim.finding.trim().toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // THE DOCTOR RUNG'S ADMITTED CODE SET — DERIVED BY FILTER, NEVER RESTATED AS A LITERAL
  // (54/ADR-007 §2d, FF-5410). A ninth control code cannot silently join or leave the gate:
  // whatever `CONTROL_FINDING_CODES` comes to hold, this set is that array minus exactly two
  // exclusions, each with its own reason.
  //
  //   - the two `verification-*` members, because `verify.md:130-132` makes the red-probe
  //     register an artefact THE VERIFY PHASE ITSELF AUTHORS, and this gate sits at the entry
  //     to verify. Gating entry to verify on verify's own output is circular and unsatisfiable
  //     for every milestone, forever, however honest its register. The obligation is not
  //     weakened but MOVED — from "before verify", where it could never be met, to "before
  //     accept", where it always can; `70/ADR-007`'s accepting gate still reads the full error
  //     set, so a red probe is still demanded before acceptance.
  //   - `control-runner-unchecked`, which is `warn` BY CONSTRUCTION (it reports that a leg did
  //     not run, never a violation to be graded) and so could never have gated anyway.
  //
  // What is left is five codes, each a fact about the item's own CODE.
  const DOCTOR_GATE_CODES = Object.freeze(
    CONTROL_FINDING_CODES.filter((code) => !code.startsWith("verification-") && code !== "control-runner-unchecked"),
  );

  // A doctor finding this gate admits: an admitted CODE at `error`.
  //
  // SEVERITY IS TAKEN, NEVER RE-DERIVED (`66/ADR-002`'s horizon, FF-5410). `severityFor`
  // answers `error` inside the acceptance horizon — the item is open, which is exactly what a
  // loop drives — and `warn` outside it, and a `pending` control is already `warn`. Measured at
  // refine: `aof work doctor --json` returns 397 findings stream-wide and 396 of them are
  // `warn`, dominated by `mtime-ahead-of-updated` (243) and `doc-over-budget` (69) on `done`
  // items. A gate that read warns would block every loop in this repository on a numbering
  // artefact. THE LOOP-READY SCORE IS NOT CONSULTED AT ALL (`53/ADR-007`).
  function admittedDoctorFindings(findings) {
    const rows = Array.isArray(findings) ? findings : [];
    return rows.filter((finding) => finding?.severity === "error" && DOCTOR_GATE_CODES.includes(finding?.code));
  }

  // THE LADDER, WALKED (54/ADR-007 §1). Each rung is invoked at the DRIVEN ITEM'S OWN SCOPE,
  // exactly as this shell already invoked `work:validate` — without that, one un-authored
  // register anywhere under `wiki/work` would stop every loop in the repository, the
  // inherited-red pathology `70/ADR-007` refuses by name.
  //
  // Each rung SHORT-CIRCUITS the ones after it, so the returned findings are the FIRST red
  // rung's and the loop re-drives `continue` carrying them. A clean walk returns no findings
  // and the caller crosses to verify exactly as it does today.
  // The envelope is the LADDER'S OWN, never a rung's result wearing another rung's findings:
  // `{ gate, findings }`, where `gate` names the rung that answered. Spreading `work:validate`'s
  // result and swapping its `findings` for the doctor's would have produced a document whose
  // other keys described a different rung's run — the class of quiet inconsistency a later
  // reader has no way to detect.
  async function invokeGateLadder(ref, ctx, narrate) {
    const validate = await invokeRegistered("work:validate", { scope: ref }, ctx);
    const validateFindings = Array.isArray(validate?.findings) ? validate.findings : [];
    await narrate(`Gate work:validate ${ref} — ${validateFindings.length} finding(s).`);
    if (validateFindings.length > 0) return { gate: "work:validate", findings: validateFindings };

    const doctor = await invokeRegistered("work:doctor", { scope: ref }, ctx);
    // Only `findings` is read. `loopReady` and every other key the doctor returns are left
    // where they are — a gate that consulted the score would gate below L3, which
    // `53/ADR-007` already rules out.
    const admitted = admittedDoctorFindings(doctor?.findings);
    await narrate(`Gate work:doctor ${ref} — ${admitted.length} admitted finding(s).`);
    return { gate: "work:doctor", findings: admitted };
  }

  async function invokeReviewGate(ref, completedRounds, input, ctx, persistedBlockerClaims, narrate = NO_PRINT) {
    const suppliedBlockerClaims = reviewClaimsFor(input, ref, completedRounds);
    const blockerClaims = suppliedBlockerClaims === undefined ? persistedBlockerClaims : suppliedBlockerClaims;
    const gate = await invokeGateLadder(ref, ctx, narrate);
    return blockerClaims === undefined ? gate : { ...gate, blockerClaims };
  }

  function persistedGateBlockerClaims(run) {
    const claims = run?.brief?.review?.blockerClaims;
    if (Array.isArray(claims)) return claims.filter(isReviewBlockerClaim);
    const legacy = run?.brief?.review?.blockerClaim;
    return isReviewBlockerClaim(legacy) ? [legacy] : undefined;
  }

  function throwRefusal(refusal) {
    const code = refusal?.code ?? "loop-bound-unresolved";
    const error = commandError(
      refusal?.message ?? refusal?.reason ?? `The loop invocation was refused (${code}).`,
      code,
      400,
    );
    const detail = refusal?.detail ?? Object.fromEntries(
      Object.entries(refusal ?? {}).filter(([key]) => !["code", "message"].includes(key)),
    );
    if (detail && Object.keys(detail).length > 0) error.detail = detail;
    throw error;
  }

  function requireDecision(decision) {
    if (decision?.refusal) throwRefusal(decision.refusal);
    if (decision?.admitted !== true && decision?.code) throwRefusal(decision);
    return decision;
  }

  // 143/01 (ADR-002 §3) — `refine`, the ELEVENTH key, appended last: the refine mode this invocation
  // drives (or would drive) under. One document shape for the probe and every end state.
  // 143/03 (ADR-004 §5) — `sessions`, the TWELFTH key, after it: the per-phase table this invocation
  // drives (or would drive) on.
  // 222/00 (ADR-001) — `codeReview` after it, only when the engine's rule says it says something.
  // 229/08 — the benchmark key last, only when a plan in scope runs one: the command it runs and its time limit.
  // 229/07 — `autonomous` only when --autonomous is on: the probe says decisions are settled from evidence.
  function loopState({ scope, level, cap, loopRunId, next, act, resumable, driven = [], refine = null, sessions = null, codeReview = null, decisionReview = null, benchmark = null, autonomous = false }) {
    return {
      scope,
      level,
      cap,
      loopRunId,
      state: stateFor(act, next),
      next: next ?? null,
      act: actShape(act),
      stops: [...LOOP_STOPS],
      resumable,
      driven,
      refine,
      sessions,
      ...(decisionReview ? { decisionReview } : {}),
      ...(declaredCodeReview(codeReview) === null ? {} : { codeReview: declaredCodeReview(codeReview) }),
      ...(benchmark == null ? {} : { benchmark }),
      ...(autonomous === true ? { autonomous: true } : {}),
    };
  }

  function storiesFact(rows, ref) {
    const stories = rows.filter((row) => row.parent === ref && row.type === "story");
    return { total: stories.length, done: stories.filter((row) => row.status === "done").length };
  }

  function hasUat(tasks) {
    return tasks.some((task) => Number(task?.counts?.uat ?? 0) > 0);
  }

  function uatCount(tasks) {
    return tasks.reduce((total, task) => total + Number(task?.counts?.uat ?? 0), 0);
  }

  const planFactsOf = (next, ctx) => planFacts.forItem(next, { projectRoot: ctx.workspace.projectRoot, runStatus: (ref) => invokeRegistered("work:run-status", { ref }, ctx) });
  async function factsFor(next, ctx, rows = null) {
    if (next?.state !== "ready") return { rows, tasks: undefined, stories: undefined };
    const planned = await planFactsOf(next, ctx);
    if (next.type === "story") {
      const result = await invokeRegistered("work:tasks", { ref: next.ref }, ctx);
      return { rows, tasks: result, stories: undefined, ...planned };
    }
    if (next.type === "milestone") {
      const listed = rows ?? await invokeRegistered("work:list", {}, ctx);
      return { rows: listed, tasks: undefined, stories: storiesFact(listed, next.ref), ...planned };
    }
    return { rows, tasks: undefined, stories: undefined, ...planned };
  }

  async function localScopeItems(scope, ctx, rows = null) {
    const listed = rows ?? await invokeRegistered("work:list", {}, ctx);
    const items = [];
    for (const row of listed) {
      if (!loopScopeIncludes(scope, row.ref) || !row.dir) continue;
      const item = await resolveItemExact(ctx, row.ref);
      if (item?.dir) items.push(item);
    }
    return { rows: listed, items };
  }

  async function resumableState(scope, ctx, { now, stalenessThreshold, input } = {}) {
    const { items } = await localScopeItems(scope, ctx);
    const runs = [];
    for (const item of items) runs.push(...await readRuns(item));
    const lastDeclaration = readLoopDeclaration(runs) ?? null;
    // What this invocation KNOWS about dead owners, beside what `stalenessMs` infers (stop.mjs).
    const ownerHorizon = await ownerHorizonFor(ctx.workspace, { resume: input?.resume === true, reclaim: input?.reclaim === true, now, loopRunId: lastDeclaration?.loopRunId, bootedAtMs: ctx.hostBootedAtMs });
    const stale = await staleRunningRuns(items, {
      now,
      stalenessThreshold: stalenessThreshold ?? heartbeatFromConfig(ctx.workspace),
      ownerHorizon,
    });
    const staleIds = new Set(stale.map((run) => run.runId));
    return {
      items,
      runs,
      stranded: stale.map((run) => ({ ref: run.itemRef, runId: run.runId, node: run.node ?? null })),
      live: runs
        .filter((run) => run.state === "running" && !staleIds.has(run.runId))
        .map((run) => ({ ref: run.itemRef, runId: run.runId, node: run.node ?? null })),
      lastDeclaration,
      ownerHorizon,
    };
  }

  function requestedSettings(input, ctx) {
    return {
      scope: typeof input?.scope === "string" ? input.scope.trim() : "",
      level: input?.level ?? DEFAULT_LEVEL,
      cap: input?.cap ?? maxAttemptsFromConfig(ctx.workspace.config) ?? 3,
    };
  }

  // 143/03 (ADR-004 §1) — the repeatable `--model` and `--thinking`, read by story 02's ONE grammar with
  // the other vocabulary guards, before any registered read; a refusal is the grammar's own code. A
  // string from an older caller is a one-element list, and `""` is absent, as 141's flag was.
  // `thinking` keeps 141's meaning: the UNPHASED `--thinking` level, or `null`. `explicit` is whether
  // any session flag was given, which is what a resume reads (ADR-004 §3).
  // 143/01 (ADR-002 §2) — `--refine` read against the one vocabulary: the member, `null` when the flag
  // is absent, and a coded refusal naming every accepted spelling for anything else, before any
  // registered read. An alias (`whole_item`) answers its member.
  const LOOP_REFINE_UNKNOWN = "loop-refine-unknown";
  const LOOP_RECLAIM_NEEDS_RESUME = "loop-reclaim-needs-resume";
  function requestedRefine(input) {
    if (input?.refine === undefined || input.refine === null) return null;
    if (LOOP_REFINE_SPELLINGS.includes(input.refine)) return resolveLoopRefine(input.refine);
    throw commandError(`--refine "${String(input.refine)}" is not a refine mode. Use one of: ${LOOP_REFINE_SPELLINGS.join(", ")}.`, LOOP_REFINE_UNKNOWN, 400);
  }

  // 147/00 — repair is on unless `--no-repair` or `work.loop.repair: false`; a non-boolean is refused
  // `loop-bound-unresolved` naming the key, with the other guards, before anything is read or driven.
  function requestedRepair(input, ctx) {
    const configured = loopRepairFromConfig(ctx.workspace);
    if (configured === null) throwRefusal({ code: "loop-bound-unresolved", field: "work.loop.repair", message: "work.loop.repair must be true or false (it is on when unset)." });
    return input?.noRepair !== true && configured;
  }

  // 143/00 (ADR-001 §1) — A SCOPE THE LOOP GRAMMAR DOES NOT ADMIT, resolved by the refine/continue
  // door's own EXACT resolver (`work:find` is a query and would guess). The row is a backlog item when
  // its `number` is `null` — strictly, for the reason `continue.mjs` spells out: a live row has no
  // `number` key at all. Anything else is `null` here, and the scope grammar answers it unchanged.
  async function backlogRowFor(scope, ctx) {
    if (typeof scope !== "string" || scope === "" || decideLoopScope(scope).admitted === true) return null;
    const row = await resolveItemExact(ctx, scope);
    return row?.number === null ? row : null;
  }

  // 143/00 (ADR-001 §4) — A DOOR THAT ACTS ON A RUNNING LOOP never promotes: a loop runs at a number, so a backlog
  // slug cannot name one. Since 229/05 the resume (`aof work resume`) is the one such door that reaches this shell.
  const LOOP_BACKLOG_REF_NOT_RUNNING = "loop-backlog-ref-not-running";
  function backlogNotRunning(row, door) {
    throw commandError(
      `\`${row.ref}\` is a backlog item, so no loop runs at it and ${door} has nothing to act on. Start it with: aof work loop ${row.ref}`,
      LOOP_BACKLOG_REF_NOT_RUNNING,
      409,
    );
  }

  // resolveInvocation(input, ctx, { promote }) — `promote: true` is the LAUNCH's alone. Every other
  // caller is read-only, and a backlog slug answers it `wouldPromote` with nothing written.
  async function resolveInvocation(input, ctx, { promote = false } = {}) {
    // 229/06 (ADR-007 §1) — a config key that still names the old phase is refused before any session
    // starts: an ignored key would run with a default the operator did not choose.
    assertNoRenamedConfigKeys(ctx?.workspace?.config);
    const sessionRequest = requestedRuntimeSessions(input, ctx);
    const requested = requestedSettings(input, ctx);
    const thinking = sessionRequest.thinking;
    // 143/01 — refused with them too.
    const refine = requestedRefine(input);
    const repair = requestedRepair(input, ctx);
    if (autoApproveRefusal(ctx.workspace) != null) throwRefusal(autoApproveRefusal(ctx.workspace)); // 215

    // Reject malformed settings before paying for any registered read. L3's
    // workspace facts are gathered only after these vocabulary guards pass.
    // `--reclaim` is a word about a RESUME: a fresh start has no dead loop to speak for.
    if (input?.reclaim === true && input?.resume !== true) {
      throw commandError("--reclaim settles the runs a dead loop left running, so it only means something on a resume — pass it with --resume (or with --hand-off, which asks the supervisor's relaunch to do it).", LOOP_RECLAIM_NEEDS_RESUME, 400);
    }
    const requestedLevel = requireDecision(resolveLoopLevel(requested.level));
    const rubric = declaredRubric(ctx.workspace?.config);
    if (rubric != null && !usableCommand(rubric.command)) {
      throw commandError("work.rubric.command is missing or invalid: expected a non-empty argv array of strings with a non-empty executable as its first element (shell: false).", "rubric-command-unusable", 409);
    }
    // 143/00 (ADR-001 §1-§4) — a backlog slug is resolved BEFORE the scope grammar runs, and the
    // engine's grammar is not widened. A resume refuses it; a read-only caller (the probe, an L1
    // report) is told what would be promoted; only the launch promotes, through the one door, and
    // then runs at `created.ref` exactly as if the operator had typed that number.
    let promotedFrom = null;
    const backlog = await backlogRowFor(requested.scope, ctx);
    if (backlog !== null) {
      if (input?.resume === true) backlogNotRunning(backlog, "aof work resume");
      const backlogCap = requireDecision(resolveLoopBound(requested.cap));
      if (promote !== true || requestedLevel.level === "L1") {
        return { wouldPromote: backlog.ref, scope: backlog.ref, level: requestedLevel.level, cap: backlogCap.cap };
      }
      const promoted = await invokeRegistered("work:promote", { slug: backlog.ref }, ctx);
      promotedFrom = backlog.ref;
      requested.scope = promoted.created.ref;
    }
    const requestedScope = requireDecision(decideLoopScope(requested.scope));
    const requestedCap = requireDecision(resolveLoopBound(requested.cap));
    // 126/02: a LAUNCH carries the flag straight through; a RESUME hands it to the engine's
    // explicit-wins / absent-inherits rule below, which is the same rule level and cap take.
    let resolved = {
      scope: requestedScope.scope,
      level: requestedLevel.level,
      cap: requestedCap.cap,
      supervised: input?.supervised === true,
      autonomous: input.autonomous === true,
      thinking,
      // 143/03 — the per-phase table; a resume replaces it below.
      sessions: resolveSessionTable(ctx.workspace?.config, sessionRequest.choices),
      promotedFrom,
      // 143/01 (ADR-002 §3) — the flag, else the configured mode; a resume replaces it below.
      refine: refine ?? loopRefineFromConfig(ctx.workspace),
      repair,
      holdVerify: input?.holdVerify === true,
    };
    let resume = { items: [], runs: [], stranded: [], lastDeclaration: null };

    if (input?.resume === true) {
      resume = await resumableState(resolved.scope, ctx, { now: input.now, input });
      if (resume.lastDeclaration?.execution == null) requestedSessions(input);
      const inherited = resolveLoopResume({
        scope: resolved.scope,
        level: input.level ?? (resume.lastDeclaration ? undefined : resolved.level),
        cap: input.cap ?? (resume.lastDeclaration ? undefined : resolved.cap),
        supervised: input.supervised,
        autonomous: input.autonomous,
        thinking,
        explicitSessions: sessionRequest.explicit,
        // The phases a pre-143 declaration's `thinking` is spread over — the leaf's one list.
        sessionPhases: SESSION_PHASES,
        sessionChoices: sessionRequest.choices,
        runtime: input.runtime,
        resolveExecutionResume: sessions.resolveExecutionResume,
        refine,
        declaration: resume.lastDeclaration,
      });
      if (inherited?.refusal) throwRefusal(inherited.refusal);
      if (inherited && typeof inherited === "object") {
        resolved = {
          scope: inherited.scope ?? resolved.scope,
          level: inherited.level ?? resolved.level,
          cap: inherited.cap ?? resolved.cap,
          supervised: inherited.supervised === true,
          autonomous: inherited.autonomous === true,
          thinking: inherited.thinking ?? null,
          // 143/03 (ADR-004 §3) — the recorded flag choices (or the new flags alone), resolved against
          // the CURRENT config, so a config edit is the operator's standing choice.
          sessions: resolveSessionTable(ctx.workspace?.config, inherited.sessionChoices ?? {}),
          promotedFrom: inherited.promotedFrom ?? null,
          // 143/01 — explicit wins, the declaration's is inherited, and a pre-143 one (none recorded)
          // reads as the configured mode.
          refine: inherited.refine == null ? loopRefineFromConfig(ctx.workspace) : resolveLoopRefine(inherited.refine),
          repair,
          holdVerify: input?.holdVerify === true,
        };
      }
    } else {
      resume = await resumableState(resolved.scope, ctx, { now: input.now, input });
    }

    const planned = await planFacts.forRun(resume.items, input);
    if (planned.direct) resolved.direct = true;
    const owner = resume.items.find(item => !item.ref.includes("/"));
    if (owner && plans?.decisionSubject) planned.subject = await plans.decisionSubject(owner, { readRuns, runs: resume.runs });
    await resolveRuntimeInvocation({ input, ctx, resume, resolved, sessionRequest, planned });
    // 229/08 (Q1) — a plan that runs a benchmark in a project that cannot is refused here, before any session.
    if (planned.benchmark) {
      const benchmark = benchmarkFromConfig(ctx.workspace);
      const refused = benchmarkRefusal(benchmark);
      if (refused != null) throw commandError(refused.message, refused.code, 400);
      resolved.benchmark = { step: PLAN_STEP_NAMES.benchmark, command: benchmark.line, timeLimitMs: benchmark.timeLimitMs };
    }

    let l3Gate = null;
    if (resolved.level === "L3") {
      const [doctor, checked] = await Promise.all([
        invokeRegistered("work:doctor", { scope: resolved.scope }, ctx),
        invokeRegistered("work:controls-check", {}, ctx),
      ]);
      // `check` answers both halves; the gate reads the groundedness one (228/ADR-006 §1).
      l3Gate = { loopReady: doctor?.loopReady ?? null, groundedness: checked?.groundedness ?? null };
      requireDecision(resolveLoopLevelGate(resolved.level, l3Gate));
    }

    return { ...resolved, l3Gate, resume };
  }

  // milestone 124 / story 01 (ADR-005 §5) — THE SET-ASIDE, APPLIED TO THE OFFER.
  //
  // `work:next` answers with the head of the ready set PLUS the set itself (`src/work.mjs:1563`,
  // each member in `ready()`'s shape at `:1301-1308`). A unit handed back to its plan is still
  // `ready`, so the very next tick offers it again — forever. Set-aside is therefore not a bound
  // but the walk's own memory, and it is what makes the hand-off progress rather than a livelock
  // dressed as one.
  //
  // It selects a DIFFERENT MEMBER of the set the walk already received. It does not re-ask
  // `work:next`, does not widen the scope, and does not suppress the set-aside unit's dependants
  // — which would silently shrink the range while reporting that it ran.
  //
  // `null` means every ready member has been set aside. That is the walk's terminus, and the
  // halt for it is the ENGINE's (`decideReadySetExhausted`) rather than one minted here.
  function offerFrom(answer, setAside) {
    if (!(setAside instanceof Set) || setAside.size === 0) return answer;
    if (answer?.state !== "ready" || !setAside.has(answer.ref)) return answer;
    const member = (Array.isArray(answer.readySet) ? answer.readySet : []).find((row) => !setAside.has(row?.ref));
    const { delivery, ...rest } = answer;
    return member === undefined ? null : { ...rest, ...member };
  }

  async function nextDecision(scope, level, cap, ctx, extra = {}) {
    // `setAside` is the WALK's bookkeeping and never an engine input — it is lifted out here so
    // it cannot ride `...extra` into `decideLoop` and become a ninth fact the decider reads.
    // 129/04 (ADR-001 §3) — `throughReview` is the ASK's, not the engine's: the BUILD phase walks
    // `work:next --through-review` and the engine reads the answer it is handed. `concurrency` and
    // `unrefined` (ADR-001 §4's two additive inputs) stay in `engineExtra` and ride into the decider.
    // 229/04 — `holdVerify` is the RUN's: a range holds a joint-gated member at built-and-reviewed. Its walk asks
    // `work:next --through-review`, so a story in review satisfies what depends on it and the next is built, and the
    // walk is done once every story is in review; a decision the engine still makes to drive verify is answered as
    // done, held, and the range drives that verify once its gate is approved.
    const { setAside = null, throughReview = false, holdVerify = false, completedBuilds, pendingFixes, ...engineExtra } = extra;
    const answer = await invokeRegistered("work:next", { scope, ...(throughReview === true || holdVerify === true ? { throughReview: true } : {}) }, ctx);
    const next = offerFrom(answer, setAside);
    if (next === null) {
      return { next: answer, facts: { rows: engineExtra.rows ?? null, tasks: undefined, stories: undefined }, decision: null, exhausted: true };
    }
    const facts = await factsFor(next, ctx, engineExtra.rows ?? null);
    if (facts.plan?.direct) facts.built = completedBuilds?.has(next.ref) && !pendingFixes?.has(next.ref);
    const decided = requireDecision(decideLoop({
      scope,
      level,
      cap,
      next,
      ...(facts.tasks !== undefined ? { tasks: facts.tasks } : {}),
      ...(facts.stories !== undefined ? { stories: facts.stories } : {}),
      ...planFacts.engineInputs(facts),
      ...engineExtra,
    }));
    const held = holdVerify === true && decided.act?.act === "drive" && decided.act.phase === "verify";
    const decision = held ? { ...decided, act: { act: "done", held: "verify", ref: decided.act.ref } } : decided;
    return { next, facts, decision, exhausted: false };
  }

  async function probeLoop(input, ctx) {
    const resolved = await resolveInvocation(input, ctx);
    // 143/00 (ADR-001 §4) — the probe is read-only, so a backlog slug is answered, never promoted.
    if (typeof resolved.wouldPromote === "string") return backlogProbe(resolved);
    const { scope, level, cap, l3Gate, resume } = resolved;
    const { next, decision } = await nextDecision(scope, level, cap, ctx, { l3Gate, refine: resolved.refine, holdVerify: resolved.holdVerify });
    return loopState({
      scope,
      level,
      cap,
      loopRunId: randomUUID(),
      next,
      act: decision.act,
      resumable: { stranded: resume.stranded, lastDeclaration: resume.lastDeclaration },
      refine: resolved.refine,
      sessions: resolved.sessions,
      codeReview: resolved.codeReview,
      decisionReview: resolved.decisionReview,
      benchmark: resolved.benchmark ?? null,
      autonomous: resolved.autonomous === true,
    });
  }

  // 143/00 (ADR-001 §4) — what a read-only door answers for a backlog slug: the slug it would
  // promote, and no `next` or `act`, because nothing can be decided for a scope with no number yet.
  function backlogProbe({ wouldPromote, level, cap }) {
    return { scope: wouldPromote, level, cap, wouldPromote };
  }

  // 229/05 (ADR-006 §5) — the stop's, the hand-off's and the start request's command faces moved to the lifecycle
  // verbs (`commands/lifecycle.mjs`, and `aof work start --hand-off`); `stopLoop`, `handOffLoop` and `handOffStart` in
  // `stop.mjs` are unchanged.

  // 191/04 (ADR-005 §4) — a fresh `--supervised` launch, never a resume, spends its scope's start request.
  async function spendStart(input, ctx, scope, narrate, why) {
    if (input?.resume === true || input?.supervised !== true) return;
    const spent = await spendStartRequest(loopStartsDir(), { workspaceId: resolveWorkspaceId(ctx.workspace), scope });
    if (spent.cleared) await narrate(`Cleared the start request for ${spent.scope} — ${why}.`);
  }

  // 102/01 — THE LOOP THIS SHELL *IS* — and, since 228/03 (ADR-004), the loop each of its phases is.
  //
  // DISCOVERED, not chosen. Three facts measured at this repository's HEAD put the shell on
  // `loop:plan-cascade` and on no other registry record:
  //
  //   - the record declares `reference: [command:work:next]` and `measurement: [command:work:next]`,
  //     and this shell's every decision tick is `invokeRegistered("work:next", { scope }, ctx)`
  //     (`nextDecision`, below);
  //   - it declares `cadence: event:per-item`, and this shell dispatches refine/continue/verify per
  //     ready item through `decideLoopPhase` (`src/work/loop.mjs`);
  //   - it declares `ceiling: [config:work.loop.maxAttempts]`, and that is literally the bound
  //     `requestedSettings` resolves this shell's cap from.
  //
  // Since 228/03 each phase declares its own loop from `PHASE_LOOPS` (`src/phase-loops.mjs`, the
  // table's one home), naming the shell as `parent`, under the SAME loop run id (ADR-004). The ids
  // are constants, never derived from `scope` or `level` (F-78-A), and no flag sets them;
  // `SHELL_LOOP_ID` stays exported beside the table, for the drift checks (F-78-E).

  function declarationFor({ loopRunId, scope, level, cap, l3Gate, phase, cycle, startedAt, supervised, thinking, promotedFrom, refine, sessions, autonomous, codeReview, decisionReview, execution }) {
    // The id is an INPUT to the engine, exactly as `loopRunId` and `startedAt` are. Nothing here
    // opens `.aof/controls/` to obtain or validate it: whether it resolves to a declared node is the
    // reader's question, answered as a `ran-undeclared` gap and never as a run-time refusal.
    //
    // `supervised` arrives the same way, already resolved by `resolveLoopResume`'s explicit-wins /
    // absent-inherits rule (126/02) — this seam carries it, it does not decide it. `thinking` (141)
    // arrives the same way, already a canonical level or `null`, and so does `promotedFrom` (143/00).
    return buildLoopDeclaration({ loopRunId, scope, level, cap, l3Gate, phase, cycle, startedAt, supervised, thinking, promotedFrom, refine, sessions, autonomous, codeReview, decisionReview, ...phaseLoop(phase), ...(execution == null ? {} : { execution }) });
  }

  function haltDecision(stop, ref, producer) {
    return { act: "halt", stop, ref, producer };
  }

  function storeStop(error) {
    const mapped = mapStoreRefusal(error);
    return mapped == null ? null : haltDecision(mapped.stop, null, mapped.producer);
  }

  // ===================== 129/04 — THE THREE PHASES OF `refine_first` (ADR-001 §3) =====================

  // THE IN-SCOPE STORIES WITH NO TASKS, NOT `done`, IN STREAM ORDER — the engine's `unrefined`
  // input, gathered by the shell (ADR-001 §7: the shell hands facts, the engine decides). Asked
  // through `work:tasks`, the same read `factsFor` already makes for the head.
  async function unrefinedStories(scope, ctx) {
    const listed = await invokeRegistered("work:list", {}, ctx);
    const refs = [];
    for (const row of listed) {
      if (row?.type !== "story" || row.status === "done" || !loopScopeIncludes(scope, row.ref)) continue;
      const tasks = await invokeRegistered("work:tasks", { ref: row.ref }, ctx);
      if ((Array.isArray(tasks?.tasks) ? tasks.tasks : []).length === 0) refs.push(row.ref);
    }
    return refs;
  }

  // THE LOOP COMMITS ITS OWN WRITES (ADR-002 §2) at the end of REFINE, so the lanes — cut from
  // HEAD — see the contracts: `git add -- <milestone dir>` + `commit --no-verify` under the mesh
  // identity, scoped to the in-scope drivers' folders and NOTHING else; what remains dirty is
  // the operator's. Through `commitWorktreeChanges` with `paths` — the one commit verb, in its
  // home — and never a second spelling here. A refusal RESTORES the index for the paths it staged
  // (the primary is never left half-staged) and halts `lane-merge-refused` with producer
  // `dispatch:commit-own-writes:<code>` naming git's message. The tip is the commit's own (160/ADR-001 §4).
  async function commitOwnWrites(scope, ctx, { node, exec, message = `aof(loop): refine ${scope}` } = {}) {
    const { items } = await localScopeItems(scope, ctx);
    const root = ctx.workspace.projectRoot;
    const paths = items
      .filter((item) => /^\d+$/u.test(item.ref) && typeof item.dir === "string")
      .map((item) => path.relative(root, item.dir).replaceAll("\\", "/"))
      .filter((rel) => rel.length > 0 && !rel.startsWith(".."));
    if (paths.length === 0) return { committed: false, sha: null };
    const git = resolveExec({ exec });
    const recording = recordCommitTip(git);
    try {
      const { committed } = await commitWorktreeChanges(root, { message, node, exec: recording, paths });
      if (!committed) return { committed: false, sha: null };
      return { committed: true, sha: recording.tip() ?? String((await git(["rev-parse", "HEAD"], { cwd: root })).stdout ?? "").trim() };
    } catch (error) {
      try {
        await git(["reset", "-q", "--", ...paths], { cwd: root });
      } catch (resetError) {
        reportDegrade("loop-own-writes", resetError);
      }
      return { committed: false, sha: null, refused: { code: error?.code ?? "commit-failed", message: String(error?.message ?? error) } };
    }
  }

  // THE FRESH GATE (129/04, ADR-001 §4; RULINGS 2026-09-13). Validate + doctor through the
  // ladder that STAYS here, then the RECORDED grade, read in order and never re-run:
  //   1. `brief.grade` on the story's latest run — `work:grade` without `run` answers it as
  //      `recorded` (the sequential shape, a successor run carrying the grade);
  //   2. else the last progress sample of the story's latest `continue` run — the lane's final
  //      clean delta has no successor in the lane, so the ledger's `failingScenarios` is the
  //      verdict: `0` clean, `> 0` a fail whose findings are the fix's;
  //   3. else — a story moved to `in-review` outside any loop — validate + doctor alone.
  // A recorded `indeterminate` that is not `rubric-unconfigured` halts `grade-indeterminate` as
  // rung 3 does. The gate is asked with the story's own continue cycle (1 for a story this loop
  // never drove), so its re-drive is the cycle after; the story's counter is seeded to say so.
  async function freshGate(ref, { next, facts }, ctx, {
    input, narrate, reviewRounds, reviewBlockerCounts, cycles, resolved, reviewCap, pendingFixes, pendingGrades, loopRunId,
  }) {
    const completedRounds = reviewRounds.get(ref) ?? 0;
    const gate = await invokeReviewGate(ref, completedRounds, input, ctx, undefined, narrate);

    let recordedGrade = null;
    let gradedFindings = [];
    let route = "proceed";
    let stopCode = null;
    let recorded = null;
    try {
      recorded = await invokeRegistered("work:grade", { ref }, ctx);
    } catch (error) {
      reportDegrade("loop-recorded-grade", error);
    }
    // THE RECORDED GRADE COUNTS ONLY ON A SUCCESSOR of the story's latest continue run: a grade on
    // the continue run ITSELF is the one that CAUSED that drive (ADR-008 §3 writes it on the run it
    // re-drove), never that drive's own verdict — a lane's re-driven story would otherwise read its
    // pre-fix failure as its verdict. The run ids are lexically creation-ordered.
    const item = await resolveItemExact(ctx, ref);
    const runs = item?.dir == null ? [] : await readRuns(item);
    const lastContinue = [...runs].reverse().find((run) => run?.brief?.loop?.phase === "build");
    const onSuccessor = typeof recorded?.recordedRunId === "string"
      && (lastContinue == null || recorded.recordedRunId > lastContinue.runId);
    const recordedAnswer = recorded?.recorded == null || !onSuccessor ? null : { configured: true, grade: recorded.recorded };
    const summary = gradeSummary(recordedAnswer);
    if (summary != null) {
      recordedGrade = recordedAnswer.grade;
      gradedFindings = gradeFindings(recordedAnswer);
      const act = gradeRoute(recordedAnswer);
      route = act === "redrive" ? "redrive" : act === "halt" ? "halt" : "proceed";
      stopCode = gradeStopCode(recordedAnswer);
      await narrate(
        summary.verdict === "indeterminate"
          ? `Gate work:grade ${ref} — indeterminate${summary.codes.length > 0 ? ` (${summary.codes.join(", ")})` : ""}.`
          : `Gate work:grade ${ref} — ${summary.verdict}${summary.codes.length > 0 ? ` (${summary.codes.join(", ")})` : ""}, ${summary.cases.failed} of ${summary.cases.total} case(s) failing.`,
      );
    } else {
      // THE LEDGER IS THE ATTEMPT RUN'S: a progress-continuation re-drive samples into the run its
      // lineage started on (`brief.progress.attemptRunId`), so the latest continue run's verdict is
      // read off that ledger — its own would be empty.
      const attemptRun = runs.find((run) => run.runId === lastContinue?.brief?.progress?.attemptRunId) ?? lastContinue;
      const samples = lastContinue == null ? [] : await readProgressSamples(item, attemptRun, {
        ...(typeof ctx.onProgressFault === "function" ? { onFault: ctx.onProgressFault } : {}),
      });
      const last = samples.at(-1) ?? null;
      if (last != null) {
        const delta = last.failingScenarios;
        route = delta > 0 ? "redrive" : "proceed";
        if (delta > 0) gradedFindings = [{ gate: "work:grade", code: "build-still-failing", failingCount: delta, runId: lastContinue.runId }];
        await narrate(`Gate work:grade ${ref} — ${delta > 0 ? "fail" : "pass"} (recorded delta ${delta} on run ${lastContinue.runId}).`);
      } else {
        await narrate(`Gate work:grade ${ref} — no recorded grade; verify's ceremony grades the tree.`);
      }
    }

    const gatedFindings = mergeGateFindings(gate, gradedFindings);
    const gradedGate = { ...gate, findings: gatedFindings };
    const key = `${ref}\0build`;
    const cycle = Math.max(1, cycles.get(key) ?? 0);
    const gateDecision = requireDecision(decideLoop({
      scope: resolved.scope,
      level: resolved.level,
      l3Gate: resolved.l3Gate,
      cap: resolved.cap,
      next,
      tasks: facts.tasks,
      ...planFacts.engineInputs(facts),
      lastPhase: "build",
      cycle,
      gate: gradedGate,
    }));
    if (gateDecision.act?.act === "halt") {
      return { halt: { act: gateDecision.act, details: { cap: resolved.cap, findings: await accumulatedRecord(ctx, ref, loopRunId, { gate, trailing: recordedGrade }) } } };
    }
    if (gatedFindings.length > 0 || route === "redrive") {
      const reviewDecision = decideReviewGate({
        completedRounds,
        cap: reviewCap,
        hardCap: MAX_REVIEW_ROUNDS,
        previousBlockerCount: reviewBlockerCounts.get(ref),
        findings: gatedFindings,
        ...(Object.prototype.hasOwnProperty.call(gate, "blockerClaims") ? { blockerClaims: gate.blockerClaims } : {}),
      });
      if (reviewDecision.act === "halt") {
        return { halt: { act: { ...reviewDecision, ref }, details: { round: reviewDecision.round, reviewCap: reviewDecision.cap, blockerClasses: reviewDecision.blockerClasses, workItems: reviewDecision.workItems } } };
      }
      reviewRounds.set(ref, reviewDecision.round);
      if (reviewDecision.blockerCount > 0) reviewBlockerCounts.set(ref, reviewDecision.blockerCount);
      // THE FIX IS OF THE LATEST BUILD: the driver applies a fix only when it names the build run
      // it fixes (`fixSource.buildRun`), and resumes that build's session only when this node
      // drove it (`admitResumeBuildRun`) — a lane's child session is never resumable from the primary.
      // A story moved to `in-review` with no build run at all (by hand, or in a lane whose records
      // never came home) still receives its findings: the driver applies a fix only under a named
      // `buildRun`, so the gate names ITSELF — no session to resume, the launch degrades cold.
      pendingFixes.set(ref, fixTransport({
        buildRun: lastContinue ?? { runId: null, sessionId: null, node: null, phase: "gate" },
        resumeBuildRun: lastContinue == null ? null : admitResumeBuildRun(lastContinue, meshNodeIdOf(ctx.workspace.config)),
        findings: gatedFindings,
        changeBaseline: null,
        blocker: reviewDecision.blocker,
        blockers: reviewDecision.blockers,
        blockerCount: reviewDecision.blockerCount,
      }));
      if (recordedGrade != null) pendingGrades.set(ref, recordedGrade);
      // The counter is SEEDED at the cycle the gate was asked with, so the drive path's own
      // arithmetic (`prior + 1`) lands the re-drive on the cycle the engine named.
      if (!cycles.has(key)) cycles.set(key, cycle);
      return { act: { act: "drive", ref, phase: "build", cycle: cycle + 1 } };
    }
    if (route === "halt") {
      return { halt: { act: haltDecision("grade-indeterminate", ref, gradeStopProducer(stopCode)), details: { verdict: summary?.verdict, codes: summary?.codes, cases: summary?.cases, ...(Number.isInteger(recordedGrade?.runner?.exit) && recordedGrade.runner.exit !== 0 ? { exit: recordedGrade.runner.exit } : {}) } } };
    }
    if (recordedGrade != null) pendingGrades.set(ref, recordedGrade);
    return { act: { act: "drive", ref, phase: "verify", cycle: 1 } };
  }

  function reportFacts(details = {}) {
    const entries = Object.entries(details).filter(([, value]) => value != null);
    if (entries.length === 0) return "";
    return ` Details: ${entries.map(([key, value]) => `${key}=${typeof value === "string" ? value : JSON.stringify(value)}`).join("; ")}.`;
  }

  async function reportLine(report, state, details = {}, parkedItems) {
    notePermissionHalt(state.act, details);
    await noteApprovalRemedy(state.act, details, { trust, workspace: report.haltWorkspace, scope: state.scope }); // 215
    for (const row of state.driven) {
      await report(`Driven ${row.ref} — ${row.phase} (${row.outcome}).`);
    }
    const acceptedMilestones = [...new Set(state.driven
      .filter((row) => row.phase === "verify" && row.outcome === "done" && /^\d+$/u.test(row.ref))
      .map((row) => row.ref))];
    for (const ref of acceptedMilestones) {
      await report(`Accepted milestone ${ref}.`);
    }
    // 131/03 (ADR-004 §4, DESIGN §4) — A HALT THAT PARKED ASKS PRINTS THEM, whatever the stop: the
    // halt line names each parked entry in four keys and stays one line, and the ask block follows
    // it on `report` — the account — so the answer command is never lost (task 05).
    if (parkedItems?.size) {
      const entries = new Map((details.parked ?? []).map(entry => [entry.ref, entry]));
      for (const [ref, entry] of parkedItems) entries.set(ref, entry);
      const parked = [...entries.values()];
      details = { ...details, parked, ...(parked.some(entry => entry.itemType != null) ? { humanSignoff: "required" } : {}) };
    }
    const parked = Array.isArray(details.parked) && details.parked.length > 0 ? details.parked : null;
    const shown = parked == null ? details : { ...details, parked: parked.map(({ ref, runId, sessionId, askedAt, itemType, uat }) => itemType == null ? { ref, runId, sessionId, askedAt } : { ref, itemType, uat }) };
    const line = `${renderLoopState(state)}${reportFacts(shown)}`;
    // 147 — the halt line, kept on this body's own printer for the launch's hand-over and re-print.
    if (state.act?.act === "halt") report.lastHalt = { line, details: shown };
    await report(line);
    if (parked != null) for (const line of askBlockLines(parked.filter(entry => entry.itemType == null))) await report(line);
  }

  async function runL1({ scope, level, cap, loopRunId, startedAt, resume, refine, sessions, codeReview, decisionReview }, ctx, report) {
    const { rows } = await localScopeItems(scope, ctx);
    const first = await nextDecision(scope, level, cap, ctx, { rows, refine });
    const reports = [];
    for (const row of rows) {
      if (!loopScopeIncludes(scope, row.ref) || row.status === "done") continue;
      const next = { ...row, state: "ready", path: row.dir };
      const facts = await factsFor(next, ctx, rows);
      const decision = requireDecision(decideLoop({
        scope,
        level,
        cap,
        next,
        refine,
        ...(facts.tasks !== undefined ? { tasks: facts.tasks } : {}),
        ...(facts.stories !== undefined ? { stories: facts.stories } : {}),
        ...planFacts.engineInputs(facts),
      }));
      reports.push({ ref: row.ref, ...actShape(decision.act) });
      if (row.type === "story" || facts.plan?.direct) await invokeRegistered("work:validate", { scope: row.ref }, ctx);
    }
    const state = loopState({
      scope,
      level,
      cap,
      loopRunId,
      next: first.next,
      act: first.decision.act,
      resumable: { stranded: resume.stranded, lastDeclaration: resume.lastDeclaration },
      refine,
      sessions,
      codeReview, decisionReview,
    });
    for (const row of reports) await report(`${row.ref} — ${row.act}${row.phase ? ` ${row.phase}` : ""}${row.stop ? ` (${row.stop})` : ""}`);
    return state;
  }

  function reconstructCycleCounts(runs, loopRunId) {
    const cycles = new Map();
    for (const record of runs ?? []) {
      const declaration = record?.brief?.loop;
      if (declaration?.loopRunId !== loopRunId) continue;
      if (typeof record.itemRef !== "string" || typeof declaration.phase !== "string") continue;
      if (!Number.isInteger(declaration.cycle) || declaration.cycle < 1) continue;
      const key = `${record.itemRef}\0${declaration.phase}`;
      cycles.set(key, Math.max(cycles.get(key) ?? 0, declaration.cycle));
    }
    return cycles;
  }

  function recoverBuildProgress(runs, loopRunId) {
    const records = (Array.isArray(runs) ? runs : []).filter(run =>
      run?.brief?.loop?.loopRunId === loopRunId && run?.brief?.loop?.phase === "build");
    const byId = new Map(records.map(run => [run.runId, run]));
    const reviewRounds = new Map(), reviewBlockerCounts = new Map(), progressStates = new Map();
    for (const run of records) {
      const { itemRef, brief, state } = run;
      const { progress, review } = brief;
      if (state === "done") {
        // The first completed build starts the review. Only subsequent builds spend a round.
        if (progress?.continuation !== true) reviewRounds.set(itemRef, (reviewRounds.get(itemRef) ?? -1) + 1);
        const count = review?.admittedBlockerCount;
        if (Number.isSafeInteger(count) && count > 0) reviewBlockerCounts.set(itemRef, count);
      }
      if (!Number.isSafeInteger(progress?.resets) || progress.resets < 0) continue;
      progressStates.set(itemRef, {
        resets: progress.resets,
        attemptRun: typeof progress.attemptRunId === "string" ? byId.get(progress.attemptRunId) ?? null : run,
        summary: progress.summary ?? null,
      });
    }
    return { reviewRounds, reviewBlockerCounts, progressStates };
  }

  // runLoopLaunch(input, ctx) — THE LAUNCH BODY (131/03, task 06 ruling 7): everything the `cli.launch`
  // closure did after installing the diag recorder and the printer. It awaits the loop and then
  // announces a halt ONCE, after the whole account has been printed (ADR-005 §4): every halt the body
  // RETURNS except the question's own (`session-needs-input` announced itself), and never a `done`, a
  // hand-off, an L1 report or a `Nothing to resume`. It is awaited, and it changes neither the state
  // nor the exit code; a body that throws announces nothing.
  //
  // 147 — a halt is first handed to a repair session (`repairLaneHalt`, cycle.mjs). A repair that
  // ends done RE-ENTERS the body with `resume: true` in this process, on the input it started with (the
  // number a backlog slug was promoted to); anything else re-prints the halt line with the repair's
  // facts and announces the halt once. A repaired halt is announced to nobody.
  async function runLoopLaunch(input, ctx = {}) {
    const printer = ctx.report ?? NO_PRINT;
    let body = input;
    for (;;) {
      let ended = null;
      const state = await runLoopBody(body, { ...ctx, onLoopEnd: (end) => { ended = end; ctx.onLoopEnd?.(end); } });
      const act = ended?.act;
      if (!(act?.act === "halt" && ended.nothingToResume !== true && ended.level !== "L1" && !isParkedHalt(act) && ended.workspace != null)) return state;
      const repaired = ended.resolved == null ? { decision: "stop", facts: null } : await repairLaneHalt({
        act, halt: ended.halt ?? {}, loopRunId: ended.loopRunId, repairOn: ended.resolved.repair === true, diagLog: ctx.diagLogPath ?? null, scope: state.scope,
        declare: () => declarationFor({ ...ended.resolved, loopRunId: ended.loopRunId, phase: "repair", cycle: 1, startedAt: ended.startedAt }),
        now: input.now ?? new Date().toISOString(), narrate: input.quiet === true ? NO_PRINT : printer,
      }, { ...ctx, workspace: ended.workspace });
      if (repaired.decision === "resume") {
        await printer(`Repaired ${act.stop} at ${act.ref ?? state.scope} (run ${repaired.runId}) — resuming ${state.scope}.`);
        // `--reclaim` is spent by the pass it was typed for: it vouched for the runs standing then.
        body = { ...input, reclaim: false, scope: state.scope, resume: true, repairResume: true };
        continue;
      }
      if (repaired.facts != null) await printer(`${renderLoopState(state)}${reportFacts({ ...(ended.halt?.details ?? {}), ...repaired.facts })}`);
      const at = new Date(input.now ?? Date.now());
      const envelope = buildNotifyEnvelope("loop-halted", {
        ref: state.scope,
        elapsedMs: Math.max(0, at.getTime() - Date.parse(ended.startedAt)) || 0,
        stop: { id: act.stop ?? null, producer: act.producer ?? null, remedy: act.remedy ?? loopHaltRemedy(state), ref: act.ref ?? null },
      }, { config: ended.workspace.config, now: () => at });
      await notify(ended.workspace, envelope, ctx.notifyOptions ?? {});
      return state;
    }
  }

  // runLoopBody(input, ctx) — the loop, then ONE call of `ctx.onLoopEnd` (131/03, task 06 ruling 11)
  // just before it returns a state: the RAW act (the loop document's `actShape` drops `remedy`), the
  // loop's `startedAt`, its level, the workspace, and whether it was a `Nothing to resume`. A body
  // that throws calls no sink: its death is the next `--resume`'s to report.
  // A step's drive ceiling: its plan budget, else the loop's cap, lifted by an explicit `--cap`.
  function stepCapOf(facts, phase, cap, explicitCap) {
    const planned = facts?.plan?.caps?.[phase];
    if (planned == null) return cap;
    return Number.isSafeInteger(explicitCap) && explicitCap > planned ? explicitCap : planned;
  }

  async function runLoopBody(input, suppliedCtx = {}) {
    const { boundaryProceeds, createDecisionGate, revisingBefore } = await import("../decision-review/boundary.mjs");
    const { recordLoopStart } = await import("../loop-start.mjs");
    const end = { act: null, startedAt: null, level: null, workspace: null, nothingToResume: false };
    // `let`, for exactly one reassignment below: once the stop source is composed, every drive's
    // ctx carries its signal (130/02, ADR-003 §1), and the ctx the body drives with IS that one.
    let ctx = suppliedCtx.workspace
      ? suppliedCtx
      : {
        ...suppliedCtx,
        workspace: await loadWorkspace(process.cwd(), suppliedCtx.config ?? input.config),
      };
    // An un-injected core is SILENT, never a second printer (m42 wave (d) d1). The
    // default was `console.log` and that broke `acd-console-log-confined`'s collector
    // lane (VERIFICATION F-16): a core that prints by default is a printer whatever its
    // caller wants. The launcher body below injects the real one — the `cli.launch`
    // seam owns its own announce lines, and the machine face is the probe, which never
    // launches and so never reaches here.
    // 147 — wrapped per invocation, so the halt line `reportLine` keeps on it is this body's alone.
    const printer = suppliedCtx.report ?? NO_PRINT;
    const report = (line) => printer(line);
    report.haltWorkspace = ctx.workspace; // 215 — the checkout a halt on claude's trust or MCP prompt names
    // THE NARRATE SEAM (126/00 ADR-002, AMENDED) — DERIVED from the one injected printer, never a
    // second one and never a second parameter. Derived matters twice: no new `console.log` and so
    // no new PRINTERS row (the roster may only shrink, m42 category 2), and a caller that injects
    // ONE collector receives BOTH classes of line rather than half of them.
    //
    // The classification is by ROLE, not by call site. An ACCOUNT line is what an invocation
    // RETURNS to the operator — every `reportLine` site, the L1 row lines, and `Nothing to resume`
    // — and stays on `report`, printed under `--quiet` exactly as today. An IN-FLIGHT line is one
    // printed while a drive or a gate is still PENDING, and goes here. The call-site proxy fails on
    // its own list twice: `runL1` reaches no `reportLine` at all and its rows are an L1
    // invocation's ENTIRE output, so silencing them would make `--level L1 --quiet` print zero
    // bytes — the precise opposite of what `--quiet` promises.
    const narrate = input.quiet === true ? NO_PRINT : report;
    // 191/04 — a start refused at the door is spent too, or the supervisor would relaunch the refusal every poll.
    const resolved = await resolveInvocation(input, ctx, { promote: true }).catch(async (error) => {
      await spendStart(input, ctx, input.scope, narrate, "the loop refused to start, so the supervisor will not start it again");
      throw error;
    });
    end.resolved = resolved; // 147 — the launch repairs a lane halt with this invocation's resolution and loop id
    // 143/00 — an L1 report is read-only, so a backlog slug is answered as the probe answers it. The
    // launch face never renders a launcher's return, so the answer is printed here as an ACCOUNT line:
    // an L1 invocation that printed nothing would be the zero-byte report the narrate seam forbids.
    if (typeof resolved.wouldPromote === "string") {
      const state = backlogProbe(resolved);
      await report(renderLoopState(state));
      await suppliedCtx.onLoopEnd?.({ ...end, level: state.level });
      return state;
    }
    // 143/00 (ADR-001 §3) — the promotion's one line, before anything is driven.
    if (resolved.promotedFrom !== null && input.resume !== true) await narrate(`Promoted ${resolved.promotedFrom} → ${resolved.scope}.`);
    const startedAt = input.startedAt
      ?? resolved.resume.lastDeclaration?.startedAt
      ?? new Date().toISOString();
    end.startedAt = startedAt;
    end.workspace = ctx.workspace;
    const endState = (fields) => {
      end.act = fields.act;
      return loopState(fields);
    };
    const loopRunId = input.resume === true
      ? resolved.resume.lastDeclaration?.loopRunId ?? randomUUID()
      : randomUUID();
    end.loopRunId = loopRunId;
    const reviewCap = reviewRoundsFromConfig(ctx.workspace);
    const progressBound = buildNoProgressRoundsFromConfig(ctx.workspace);
    const progressResetBound = progressMaxResetsFromConfig(ctx.workspace);
    const scheduleToCloseMs = scheduleToCloseFromConfig(ctx.workspace);
    // THE STALENESS THRESHOLD, resolved ONCE per invocation beside the other bounds and passed to
    // every consumer: the reclaim sweep below and both deadline sites. `69/FF-6901` is that this
    // module resolves it only through `loop-bounds`, and one resolution honours that more cheaply
    // than three identical ones — the reclaim and the budget must agree by construction, since a
    // run the sweep calls stale and the clock calls alive is exactly the disagreement that
    // reproduces the bill.
    const stalenessMs = heartbeatFromConfig(ctx.workspace);
    // The owner horizon, resolved once with the scope's runs and handed to every liveness site.
    const ownerHorizon = resolved.resume.ownerHorizon ?? null;
    const resumeRetries = new Map();
    const pendingFixes = new Map();
    // Only this loop lineage's clean builds can resume at verification.
    const completedBuilds = new Set();
    // 81/03 — THE GRADE RIDES ITS OWN MAP, KEYED BY REF, and is read at exactly the one place
    // that needs it: the seam that writes `brief.grade` on the run being started
    // (`54/ADR-008 §3`). `pendingFixes` returns to the shape `70/04` declared, and
    // `ctx.loopDrive.fix` is that shape verbatim. Nothing about what lands on the run's brief
    // changes — the durable record is written where it is written today, by the same seam,
    // through `transitionRunStart`'s `edge.brief`.
    const pendingGrades = new Map();
    // 81/02 — WHICH PENDING FIXES THE RESUME PATH RECONSTRUCTED. It is a set of refs rather than
    // a key on the transport for the reason above: the bag is 70's and gains nothing. The fact
    // it carries is this shell's own bookkeeping, and it leaves the loop as a declared absence
    // on the driven row.
    const reconstructedFixes = new Set();
    const owedReviews = new Map(); // 222/02 — in-scope stories a resume found still owing a code review
    // Engine cycles and findings-driven review rounds are independent budgets.
    // Only explicit resume reconstructs either from this loop lineage; an
    // ordinary invocation's fresh id makes both maps start empty.
    const cycles = reconstructCycleCounts(resolved.resume.runs, loopRunId);
    const { reviewRounds, reviewBlockerCounts, progressStates } = recoverBuildProgress(resolved.resume.runs, loopRunId);
    // Baselines this process has measured or read back, keyed by ref — runs minted in this process
    // are not in `resolved.resume.runs`, so the map is what stops a second measurement.
    const gradeBaselines = new Map();

    // 130/02 (ADR-003 §1) — ONE SOURCE, COMPOSED HERE, once `loopRunId` is resolved: the process's
    // own SIGINT/SIGTERM and the request file under the aof home, read through one object. The
    // `process.once` pair this shell used to register is gone — the source owns the listeners,
    // persistent ones, and removes them itself at level 2 so a THIRD signal reaches node's default
    // (first drains, second cancels and settles, third kills). Composed in the BODY, not the launch
    // seam, so a foreground loop, a loop under `AOF_LOOP_DIAG=0` and a test-driven `runLoopBody`
    // all read it; a suite injects `ctx.stopSource` (the same seven members). `pollMs` is ADR-001
    // §5's default decision, spelled at the call as the ADR spells it. `stop()` is balanced against
    // `start()` on EVERY exit below — done, halt, L1 and a throw — by the one `finally` that closes
    // this body; an interval left armed after an L1 return would be a leak.
    const stopsDir = loopStopsDir();
    const source = ctx.stopSource ?? createStopSource({ loopRunId, dir: stopsDir, process, pollMs: 2000 });
    // The instant the halt's mark and the resume's clear are stamped at: the invocation's injected
    // `now` when it has one (the suites'), real time otherwise.
    const stopClock = () => (input.now == null ? new Date() : new Date(input.now));
    // The FACTS of the source at a halt, for the account's `Details` (through `reportLine`, never
    // `actShape`): the producer as a VALUE, the level, the request's path and its writer. Null
    // members are dropped by `reportFacts`, so a signal-only halt names no request and no writer.
    const stopFacts = () => {
      const request = source.request();
      const by = request?.by == null ? null : [request.by.node, request.by.pid].filter((part) => part != null).join(":");
      return {
        signal: source.producer(),
        level: source.level(),
        request: request == null ? null : stopRequestPath(stopsDir, loopRunId),
        by: by === "" ? null : by,
      };
    };
    // ADR-003 §5 — THE HALT AND THE MARK. Before the halt for a request is returned the request is
    // marked honoured, naming the run the source's abort settled `cancelled` (or `null` on a
    // drain); only the loop knows it has halted, so only the loop marks it. The mark keys on the
    // REQUEST, never the producer: a halt whose producer is a signal while a request also stands
    // is still marked. A signal-only halt writes nothing — there is no request to mark.
    const markHonoured = async (cancelled = null) => {
      if (source.request() == null) return;
      await markStopHonoured(stopsDir, loopRunId, { now: stopClock, cancelled });
    };
    // The halt itself — `operator-interrupt`, the stop id unchanged and the producer read off the
    // source (`"SIGINT"`, `"SIGTERM"` or `"stop-request"`), never a message match. `drive` is the
    // settled phase run the halt stands over, when there is one: a cancelled record names itself
    // on the mark and in `Details`; a `needs-input` drive is not settled and names its session.
    // 131/03 — a stop that arrived DURING a wait parked the ask: `parked` rides the Details, so the
    // account prints the ask block and the answer command is never lost (task 01, QA ruling 3).
    const haltOnStop = async (next, ref, drive = null, interruptedAsks = null) => {
      const cancelled = drive?.record?.state === "cancelled" ? drive.record.runId : null;
      const sessionId = drive?.outcome?.outcome === "needs-input" ? drive.outcome.sessionId ?? null : null;
      await markHonoured(cancelled);
      const state = endState({ ...resolved, loopRunId, next, act: haltDecision("operator-interrupt", ref, source.producer()), resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
      await reportLine(report, state, { ...stopFacts(), cancelled, sessionId, ...(interruptedAsks == null ? {} : { parked: interruptedAsks }) }, parked);
      return state;
    };
    // Every drive's ctx carries the source's `signal` beside the caller's own driver options
    // (ADR-003 §1): the driver honours it through the same stop bracket every other stop takes,
    // and the diag seam's `onSessionStop` survives the spread. Composed HERE, in the body, so a
    // foreground loop, a loop under `AOF_LOOP_DIAG=0` and a test-driven `runLoopBody` all carry
    // it — to the in-process drive, the retry ladder, the cross to verify and the wave alike.
    ctx = { ...ctx, agentSessionDriverOptions: { ...(ctx.agentSessionDriverOptions ?? {}), signal: source.signal } };
    if (typeof ctx.spawnPhaseDrive === "function") ctx = { ...ctx, spawnPhaseDrive: withDriveStatus(ctx.spawnPhaseDrive, { narrate, resolveItem: (ref) => resolveItemExact(ctx, ref) }) }; // 162/ADR-004: the child's status line rides `narrate`, so --quiet silences it
    const driven = [];
    // 131/03 — WHAT EVERY NEEDS-INPUT SITE OF THIS INVOCATION SHARES (ADR-004 §1): the loop's scope and
    // id, the workspace's id, and the composer's seams over this body's own source and printer. The
    // bound of a wait counts from the later of its ask and THIS invocation's start (ADR-001 §4).
    const ask = askContext({
      ctx,
      parkImmediately: resolved.autonomous === true,
      stopSource: source,
      narrate,
      bounds: { scheduleToCloseMs, heartbeatMs: stalenessMs },
      invokedAt: new Date(input.now ?? Date.now()).toISOString(),
      scope: resolved.scope,
      loopRunId,
    });

    // Parked refs belong to one invocation. The run store already owns open asks.
    const setAside = new Set();
    const parked = new Map();
    const park = (entry) => {
      setAside.add(entry.ref);
      parked.set(entry.ref, entry);
    };
    const parkUat = async (ref, itemType, uat) => {
      if (parked.has(ref)) return;
      if (uat == null) {
        const { tasks } = await invokeRegistered("work:tasks", { ref }, ctx);
        uat = uatCount(tasks);
      }
      park({ ref, itemType, uat });
      await narrate(`${ref} waits for a human sign-off${uat > 0 ? ` of ${uat} @uat scenario${uat === 1 ? "" : "s"}` : ""}.`);
    };
    const humanHalt = () => {
      const entries = [...parked.values()];
      const questions = entries.filter(entry => entry.itemType == null);
      if (questions.length) return parkedHalt(questions, haltDecision).act;
      const first = entries[0];
      return haltDecision("uat-gate", first.ref, first.itemType === "uat" ? "work:next:type=uat" : "work:tasks:counts.uat");
    };

    const parkedEnd = async (next) => {
      const { independentBlock, details } = await readParkedBlockers({
        scope: resolved.scope, rows: await invokeRegistered("work:list", {}, ctx),
        readySet: next.readySet, readNext: ref => invokeRegistered("work:next", { scope: ref }, ctx), parked,
      });
      if (!independentBlock) return { act: humanHalt(), details };
      const { act } = requireDecision(decideLoop({ ...resolved, next: independentBlock }));
      return { act, details: { ...details, waitingOn: independentBlock.waitingOn } };
    };

    const walk = async () => {
    try {
      if (input.resume === true && !resolved.resume.lastDeclaration) {
        const { next, decision } = await nextDecision(resolved.scope, resolved.level, resolved.cap, ctx, { l3Gate: resolved.l3Gate, refine: resolved.refine });
        const state = endState({
          ...resolved,
          loopRunId,
          next,
          act: decision.act,
          resumable: { stranded: [], lastDeclaration: null },
        });
        end.nothingToResume = true;
        await report(`Nothing to resume in ${resolved.scope} — no run carries a loop declaration.`);
        return state;
      }

      // 191/04 (ADR-005 §4) — spent where `--resume` clears its request, so no poll starts the scope twice.
      if (resolved.supervised === true) await spendStart(input, ctx, resolved.scope, narrate, "started by the supervisor");

      if (input.resume === true) {
        // 130/02 (ADR-003 §6; ADR-001 §4) — `--resume` CLEARS A STANDING REQUEST, and says so once.
        // A request is keyed by the loop's own id, so the only invocation that can find one is the
        // resume of the loop it stopped — the operator asking for that loop back — and it clears
        // whatever it finds, `requested` or `honoured`, before the walk. The stale rule holds by
        // construction: a fresh invocation mints a fresh id and can inherit nothing. In flight by
        // the role rule (126/ADR-002): it is not part of what the invocation returns.
        const standing = await readStopRequest(stopsDir, loopRunId);
        if (standing != null) {
          await clearStopRequest(stopsDir, loopRunId);
          await narrate(`Cleared stop request for ${loopRunId} (${standing.state}, level ${standing.level}) — resumed.`);
        }
        // 131/11 (ADR-009 §6) — the hand-off this relaunch answers is spent: cleared beside the stop
        // mark, so the supervisor's next poll lists the loop on its own liveness, not on the request.
        const handedBack = await clearResumeRequest(loopResumesDir(), loopRunId);
        if (handedBack.cleared) await narrate(`Cleared the resume request for ${loopRunId} — relaunched by the supervisor.`);
        // 131/03 (ADR-005 §4, task 06) — A LOOP THAT DIED WITHOUT A WORD IS REPORTED BY THE NEXT
        // INVOCATION OF IT: when the run the latest declaration was read from is still `running` and
        // stale, the prior loop died (`loop-died`), or was relaunched by its supervisor
        // (`loop-relaunched`, read off the PRIOR declaration). A run waiting on a human is never
        // stranded (131/01's reclaim skip), so a wait is never reported as a death. The cause is the
        // last line of the scope's newest earlier diag log.
        const declared = readLoopDeclarationRun(resolved.resume.runs);
        if (declared != null && resolved.resume.stranded.some((run) => run.runId === declared.runId)) {
          const last = await readLastLoopDiagEvent({
            dir: loopDiagLogDir(askEnvFor(ctx)),
            scopeTag: loopDiagScopeTag(["loop", resolved.scope]),
            exclude: ctx.diagLogPath ?? null,
          });
          const at = new Date(input.now ?? Date.now());
          const death = buildNotifyEnvelope(declared.brief.loop.supervised === true ? "loop-relaunched" : "loop-died", {
            ref: resolved.scope,
            elapsedMs: Math.max(0, at.getTime() - Date.parse(declared.brief.loop.startedAt)) || 0,
            outcome: { cause: last == null ? null : last.detail == null ? last.event : `${last.event} ${last.detail}` },
          }, { config: ctx.workspace.config, now: () => at });
          await notify(ctx.workspace, death, ctx.notifyOptions ?? {});
        }
        let resumedProgressHalt = null;
        const reclaimed = await transitionStaleRunsReclaimed(
          resolved.resume.items,
          {
            now: input.now,
            stalenessThreshold: stalenessMs,
            ownerHorizon,
          },
          transitionOptionsFor(ctx),
        );
        for (const entry of reclaimed) {
          // A RECLAIMED WAVE RUN IS NEVER RETRIED AS THE MILESTONE'S ACT (129/04): it carried the
          // loop's liveness for a wave (ADR-007 §2), not a drive of the milestone; the BUILD phase
          // mints a NEW one before its first dispatch. Announced like every reclaim, retried by none.
          if (entry.record?.brief?.wave == null) resumeRetries.set(phaseRetryKey(entry.item.ref, entry.record?.brief?.loop?.phase), { item: entry.item, prior: entry.record });
          await narrate(`Reclaimed ${entry.item.ref} — run ${entry.record.runId} (${entry.record.failureReason}).`);
          if (entry.ownerGone === true) await narrate(ownerHorizon.line(entry));
        }
        // What the reclaim LEFT running, and why — each run the walk would otherwise die on, named (stop.mjs).
        for (const line of await leftRunningLines(ctx.workspace, resolved.resume.items, { reclaimed, ownerHorizon, loopRunId, stalenessMs, now: input.now })) await narrate(line);
        for (const item of resolved.resume.items) {
          const itemRuns = await readRuns(item);
          const failed = itemRuns.filter((record) =>
            record.state === "failed"
            && record.brief?.wave == null
            && record.brief?.loop?.loopRunId === resolved.resume.lastDeclaration?.loopRunId);
          for (const record of failed) resumeRetries.set(phaseRetryKey(item.ref, record.brief.loop.phase), { item, prior: record });

          // A completed continue plus still-current findings is enough persisted lineage
          // to reconstruct a pending fix after interruption. The exact findings are read
          // again from their authoritative producer; change context is omitted because
          // the pre-build git baseline was intentionally not added to the run schema.
          // 129/04 — a WAVE run is a `continue`-phase run of the milestone that drove nothing itself
          // (ADR-007 §2); it is never a build to reconstruct a fix for.
          const buildRun = [...itemRuns].reverse().find((record) =>
            record.state === "done"
            && record.brief?.wave == null
            && record.brief?.loop?.loopRunId === resolved.resume.lastDeclaration?.loopRunId
            && record.brief?.loop?.phase === "build");
          if (buildRun) {
            const { plan } = await planFactsOf({ ...item, path: item.dir }, ctx);
            if (buildRun.brief.deliveryRevision !== plan?.revision) continue;
            const priorProgress = progressStates.get(item.ref) ?? { resets: 0, attemptRun: buildRun, summary: null };
            const attemptRun = priorProgress.attemptRun ?? buildRun;
            const samples = await readProgressSamples(item, attemptRun, {
              ...(typeof ctx.onProgressFault === "function" ? { onFault: ctx.onProgressFault } : {}),
            });
            // A stop can land after the build settled but before its grade. Finish the same
            // ladder on resume, retaining the original build identity and outstanding checks.
            if (plan?.direct && !samples.length) {
              owedReviews.set(item.ref, { item, plan, buildRun });
              continue;
            }
            if (samples.length > 0 && samples.at(-1).failingScenarios > 0) {
              const progressDecision = decideLoopProgress({
                samples,
                resets: priorProgress.resets,
                maxStalls: progressBound,
                maxResets: progressResetBound,
                // The engine imports nothing (F-69-V11); the deciders ride in from here,
                // which is the layer that already holds src/loop-progress.mjs.
                evaluateProgressPolicy,
                decideBuildProgress,
              });
              if (progressDecision.act === "halt") {
                resumedProgressHalt = { ...progressDecision, ref: item.ref };
                break;
              }
              if (progressDecision.act === "reset" || progressDecision.act === "continue") {
                const reset = progressDecision.act === "reset";
                progressStates.set(item.ref, {
                  resets: progressDecision.resets ?? priorProgress.resets,
                  attemptRun: reset ? null : attemptRun,
                  summary: reset ? progressDecision.summary : priorProgress.summary,
                });
                const currentNode = meshNodeIdOf(ctx.workspace.config);
                pendingFixes.set(item.ref, fixTransport({
                  buildRun,
                  resumeBuildRun: reset ? null : admitResumeBuildRun(buildRun, currentNode),
                  findings: reset
                    ? [{ code: "progress-reset", summary: progressDecision.summary }]
                    : [{ code: "build-still-failing", failingCount: progressDecision.failingCount }],
                  changeBaseline: null,
                  progressContinuation: true,
                }));
                // 81/02 — RECONSTRUCTED, AND NO GRADE WAS TAKEN FOR IT. Nothing is added to
                // `pendingGrades`: re-grading here would put a rung-3 spawn on a path
                // `54/ADR-007 §1` prices as once per completed build, and carrying the
                // pre-interruption grade forward would present evidence about the old tree as
                // evidence about the new one.
                reconstructedFixes.add(item.ref);
                continue;
              }
            }
            const completedRounds = reviewRounds.get(item.ref) ?? 0;
            const gate = await invokeReviewGate(
              item.ref,
              completedRounds,
              input,
              ctx,
              persistedGateBlockerClaims(buildRun),
              narrate,
            );
            if (Array.isArray(gate?.findings) && gate.findings.length > 0) {
              const reviewDecision = decideReviewGate({
                completedRounds,
                cap: reviewCap,
                hardCap: MAX_REVIEW_ROUNDS,
                previousBlockerCount: reviewBlockerCounts.get(item.ref),
                findings: gate.findings,
                ...(Object.prototype.hasOwnProperty.call(gate, "blockerClaims")
                  ? { blockerClaims: gate.blockerClaims }
                  : {}),
              });
              if (reviewDecision.act === "halt") {
                const { next } = await nextDecision(resolved.scope, resolved.level, resolved.cap, ctx, { l3Gate: resolved.l3Gate, refine: resolved.refine });
                const halt = { ...reviewDecision, ref: item.ref };
                const state = endState({
                  ...resolved,
                  loopRunId,
                  next,
                  act: halt,
                  resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration },
                });
                await reportLine(report, state, {
                  round: reviewDecision.round,
                  reviewCap: reviewDecision.cap,
                  blockerClasses: reviewDecision.blockerClasses,
                  workItems: reviewDecision.workItems,
                }, parked);
                return state;
              }
              reviewRounds.set(item.ref, reviewDecision.round);
              if (reviewDecision.blockerCount > 0) reviewBlockerCounts.set(item.ref, reviewDecision.blockerCount);
              const currentNode = meshNodeIdOf(ctx.workspace.config);
              pendingFixes.set(item.ref, fixTransport({
                buildRun,
                resumeBuildRun: admitResumeBuildRun(buildRun, currentNode),
                findings: gate.findings,
                changeBaseline: null,
                blocker: reviewDecision.blocker,
                blockers: reviewDecision.blockers,
                blockerCount: reviewDecision.blockerCount,
              }));
              // 81/02 — reconstructed by the resume path, so no grade was taken for it either.
              reconstructedFixes.add(item.ref);
            } else {
              completedBuilds.add(item.ref);
              const lenses = buildLenses(item.type, plan, resolved);
              if (lenses.length > 0) owedReviews.set(item.ref, { item, lenses, plan, approvals: plan?.approvals });
            }
          }
        }
        if (resumedProgressHalt != null) {
          const { next } = await nextDecision(resolved.scope, resolved.level, resolved.cap, ctx, { l3Gate: resolved.l3Gate, refine: resolved.refine });
          const state = endState({
            ...resolved,
            loopRunId,
            next,
            act: resumedProgressHalt,
            resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration },
          });
          await reportLine(report, state, progressReportFacts(resumedProgressHalt), parked);
          return state;
        }
      }

      // The source is started after the resume handling, once, and stopped by the `finally` that
      // closes this body. An L1 invocation drives nothing and reaches no tick head, so it reads no
      // level: its output at level 1 is byte-identical to its output at level 0.
      source.start();
      if (resolved.level === "L1") {
        return await runL1({ ...resolved, loopRunId, startedAt }, ctx, report);
      }
      if (input.resume !== true) await recordLoopStart(await resolveItemExact(ctx, resolved.scope), declarationFor({ ...resolved, loopRunId, phase: "loop-start", cycle: 1, startedAt }), { transitionRunStart, transitionRunComplete, node: meshNodeIdOf(ctx.workspace.config), now: input.now, options: transitionOptionsFor(ctx) });
      // 141, 143/03 — THE SESSIONS LINE, narrated ONCE, just before this invocation's first drive (the wave's
      // or the sequential walk's). A walk that stops before driving anything prints none, so its
      // loud and quiet output stay byte-identical.
      let sessionsNarrated = false;
      const narrateSessions = async () => {
        if (sessionsNarrated) return;
        sessionsNarrated = true;
        // 143/03 (ADR-004 §5) — `Sessions:`, replacing 141's `Thinking:` line; the leaf composes it.
        await narrate(sessionTableLine(resolved.sessions));
        await narrate(codeReviewLine(resolved.codeReview, resolved.sessions));
        if (resolved.decisionReview) await narrate(decisionReviewLine(resolved.decisionReview));
      };

      // milestone 124 / story 01 (ADR-005 §5) — THE UNITS HANDED BACK TO THEIR PLAN, set aside for
      // the remainder of THIS invocation. In-process on purpose: the bound that survives a resume is
      // the plan counter below (rebuilt by `reconstructCycleCounts` from the run records), and this
      // one is the walk's memory of what it has already asked a planner about. A new invocation is
      // entitled to offer the unit again — that is the outer limit ADR-005 §6 names.

      let lastSetAside = null;
      let inFlightRef = null;

      // 129/04 (ADR-008 §3) — THE BOOKKEEPING THE LADDER WRITES, handed to `settleStoryCycle` as
      // one bag so the four maps it mutates are the shell's own and nothing is copied; and THE
      // OPTIONS every ladder call shares — the rungs that STAY here (`invokeReviewGate`,
      // `haltDecision`, `readChangeUnderReview`, `requireDecision`) reach it as parameters, never
      // as a second spelling in `src/loop/`.
      const bookkeeping = { pendingFixes, pendingGrades, progressStates, reviewRounds, reviewBlockerCounts, cycles, driven, completedBuilds };
      const ladderOptions = {
        ctx,
        // 130/02 (ADR-003 §7) — the retry ladder reads the source after every attempt it settles, so
        // the order settle → interrupt → needs-input → retry holds at that drive site too.
        stopSource: source,
        // 131/03 — the ladder's and the verify cross's needs-input sites wait through the composer.
        ask,
        narrate,
        report,
        input,
        resolved,
        loopRunId,
        startedAt,
        cap: resolved.cap,
        scheduleToCloseMs,
        stalenessMs,
        node: meshNodeIdOf(ctx.workspace.config),
        invokeReviewGate,
        haltDecision,
        requireDecision,
        readChangeUnderReview,
        bounds: { reviewCap, progressBound, progressResetBound },
        declarationFor,
        hasUat,
        uatCount,
      };

      // 129/04 (ADR-001 §2-§3) — THE MODE, resolved once in the bounds home, and the PHASE it
      // drives. `sequential` (unset) is today's loop, `phase` null throughout: one act per tick in
      // the primary. `refine_first` is three phases in order — REFINE (every unrefined story, in the
      // primary, then the loop's own writes committed), BUILD (the wave, in lanes — `src/loop/wave.mjs`)
      // and VERIFY (today's ladder over the in-review stories, in the primary).
      const concurrency = loopConcurrencyFromConfig(ctx.workspace);
      const refineFirst = concurrency === REFINE_FIRST_CONCURRENCY && !resolved.direct;
      let phase = refineFirst ? "refine" : null;
      let refined = 0;
      // A plan hand-off a lane returned (124/ADR-005 §5, at the wave grain): the act the next tick
      // performs INSTEAD of asking `work:next` — the plan's refine, in the primary.
      let pendingAct = null;
      let revising = null; // 237 D6 — set by every refine act's boundary: `revisingBefore` in decision-review/boundary.mjs
      // The first turn of a cascade ends at Decide. Re-read the register after
      // each authoring turn, before handing any unfinished contract to a writer.
      const reviewBoundary = async (act, after) => {
        if (act.phase !== "refine" || !checkDecisions || !coordinateDecision) return null;
        const gate = await checkDecisions(ctx, act.ref, { inspect: true, choice: resolved.decisionReview });
        if (!after) revising = revisingBefore({ autonomous: resolved.autonomous, gate });
        if (!gate || (!after && (!gate.subject.owed || gate.returned.length))) return null;
        const unfinished = await unrefinedStories(resolved.scope, ctx);
        const answer = await coordinateDecision({ ref: gate.subject.owner, choice: gate.choice, checkpoint: resolved.scope,
          unfinished, autonomous: resolved.autonomous, loopRunId, all: act.all === true || gate.checkpoint?.all === true, cap: input?.cap }, ctx, "loop");
        if (!after) revising = revisingBefore({ autonomous: resolved.autonomous, answer });
        if (boundaryProceeds({ answer, after, autonomous: resolved.autonomous, revising })) { await narrate(answer.message); return null; }
        const halt = haltDecision("decision-review-missing", gate.subject.owner, "refine:decision-review");
        const state = endState({ ...resolved, loopRunId, next: null, act: halt,
          resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
        await reportLine(report, state, {}, parked);
        await report(answer.message);
        return state;
      };
      const waveBounds = {
        heartbeatMs: stalenessMs,
        stalenessMs,
        ownerHorizon,
        scheduleToCloseMs,
        startToCloseMs: startToCloseFromConfig(ctx.workspace),
        startupGraceMs: startupGraceFromConfig(ctx.workspace),
        // 129/07 — the loop's OWN lane bound (`work.loop.dispatch.concurrency`), resolved once in the
        // bounds home and handed to the wave, which passes it to `work:dispatch` as a narrowing of
        // the pool's bound; `null` (unset) passes nothing, and admission is the pool's as at HEAD.
        laneBound: loopDispatchConcurrencyFromConfig(ctx.workspace),
      };
      const laneMemory = { laneRetries: new Map(), liveElsewhere: new Set(), laneRuns: [], laneReentries: new Map() };
      const scopeRefs = (await localScopeItems(resolved.scope, ctx)).items.map((item) => item.ref);

      // THE ONE PRE-WALK HALT SITE (131/03, task 04 ruling 14): the reconcile's halt and the primary
      // re-entry's halts are reported here, once, before the walk begins.
      let preWalkHalt = null;
      // RECONCILE LIVE LANES BEFORE THE FIRST ASK (ADR-007 §4) — a resume under `refine_first` walks
      // nothing until every lane under the dispatch root is classified and handled; `sequential`
      // runs no reconciliation and touches no lane.
      if (input.resume === true && refineFirst) {
        const reconciled = await reconcileLanes({
          ctx,
          scopeRefs,
          narrate,
          now: input.now,
          bounds: waveBounds,
          node: ladderOptions.node,
          resolveItem: (ref) => resolveItemExact(ctx, ref),
          haltDecision,
        });
        if (reconciled.halt != null) preWalkHalt = reconciled.halt;
        else {
          laneMemory.laneRetries = reconciled.laneRetries;
          laneMemory.liveElsewhere = reconciled.liveElsewhere;
          laneMemory.laneRuns = reconciled.laneRuns;
          laneMemory.laneReentries = reconciled.laneReentries;
        }
      }
      // 131/03 (ADR-004 §5, task 04) — `--resume` RE-ENTERS every in-scope primary run still waiting on
      // a human, after the stop source has started and before the first act; asks with no waiting run
      // behind them are swept first. A park halts on the question, before any new drive is minted.
      if (preWalkHalt == null && input.resume === true) {
        const reentry = await reenterPrimaryAsks({ ctx, resumedAutonomous: resolved.autonomous, primaryRoot: ctx.workspace.projectRoot, scope: resolved.scope, items: resolved.resume.items, park, parkUat, ask, bookkeeping, ladderOptions, input, stalenessMs, ownerHorizon, narrate, factsFor });
        if (reentry.stopped) return await haltOnStop(null, reentry.ref, reentry.drive, reentry.parked);
        preWalkHalt = reentry.halt;
      }
      // 222/02 (ADR-003) — a resume settles the code review its records still owe (a pass not yet run,
      // a clean verdict not yet promoted, a fix already admitted) before its first act: nothing is rebuilt.
      for (const [ref, review] of preWalkHalt == null ? owedReviews : []) {
        await narrateSessions();
        const reviewed = await settleResumedReview({ ref, ...review }, bookkeeping, ctx, { ...ladderOptions, now: input.now });
        if (reviewed.next === "halt") { preWalkHalt = reviewed.halt; break; }
      }
      if (preWalkHalt != null) {
        const state = endState({ ...resolved, loopRunId, next: null, act: preWalkHalt.act, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
        await reportLine(report, state, preWalkHalt.details, parked);
        return state;
      }

      for (;;) {
        // 130/02 (ADR-003 §2) — THE TICK HEAD READS THE SOURCE: one poll of the request file per
        // tick, beside the interval the source arms; the level is read below, once the tick knows
        // which ref it would have driven.
        await source.poll();
        // ---- BUILD: the wave, in lanes (ADR-001 §3, ADR-008 §1) ----
        if (phase === "build") {
          await narrateSessions();
          const built = await runWaveBuild({
            ctx,
            resolved,
            loopRunId,
            startedAt,
            declarationFor,
            bookkeeping,
            ladderOptions,
            setAside,
            parked, park, parkUat,
            narrate,
            report,
            now: input.now,
            bounds: waveBounds,
            scopeRuns: resolved.resume.runs,
            laneRuns: laneMemory.laneRuns,
            laneRetries: laneMemory.laneRetries,
            liveElsewhere: laneMemory.liveElsewhere,
            laneReentries: laneMemory.laneReentries,
            resolveItem: (ref) => resolveItemExact(ctx, ref),
            haltDecision,
            requireDecision,
            // 130/02 — the wave reads the SAME source (ADR-001 §6): its first level drains the
            // lanes, its signal aborts every child, and the request file reaches it through the
            // wave's own polls.
            stopSource: source,
            commitOwnWrites: (exec) => commitOwnWrites(resolved.scope, ctx, { node: ladderOptions.node, exec: exec ?? ctx.exec, message: `aof(loop): wave ${resolved.scope}` }),
            planFactsFor: planFactsOf,
          });
          if (built.outcome === "halt") {
            // A wave halted on the operator's stop carries the source's facts beside its own
            // (the drained and cancelled lanes) and marks the request honoured; the lanes it
            // cancelled are named by ref in its details, so the mark carries no single run.
            const onStop = built.act.stop === "operator-interrupt";
            if (onStop) await markHonoured(null);
            const state = endState({ ...resolved, loopRunId, next: null, act: built.act, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
            await reportLine(report, state, onStop ? { ...stopFacts(), ...built.details } : built.details, parked);
            return state;
          }
          if (built.outcome === "handoff") {
            // A lane's cycle cap handed its unit to the plan (124/ADR-005): the plan's refine is
            // the shell's to drive, in the primary, exactly as REFINE drives one — then the loop's
            // own writes are committed and the wave re-asks.
            lastSetAside = built.act.ref;
            pendingAct = built.act;
            phase = "refine";
            continue;
          }
          phase = "verify";
          continue;
        }

        const unrefined = phase === "refine" && pendingAct == null ? (await unrefinedStories(resolved.scope, ctx)).filter(ref => !parked.has(ref)) : undefined;
        const { next, facts, decision, exhausted } = pendingAct != null
          ? { next: null, facts: { tasks: undefined, stories: undefined }, decision: { act: pendingAct }, exhausted: false }
          : await nextDecision(resolved.scope, resolved.level, resolved.cap, ctx, {
            l3Gate: resolved.l3Gate,
            setAside,
            completedBuilds, pendingFixes,
            refine: resolved.refine,
            holdVerify: resolved.holdVerify,
            ...(refineFirst ? { concurrency, ...(unrefined === undefined ? {} : { unrefined }) } : {}),
          });
        pendingAct = null;
        // ---- REFINE ends when the engine stops answering refine: the loop commits its own
        // writes so the lanes, cut from HEAD, see the contracts (ADR-002 §2) ----
        if (phase === "refine" && !(decision?.act?.act === "drive" && decision.act.phase === "refine") && source.level() < 1) {
          const committed = refined > 0 ? await commitOwnWrites(resolved.scope, ctx, { node: ladderOptions.node, exec: ctx.exec }) : { committed: false, sha: null };
          if (committed.refused != null) {
            const halt = haltDecision("lane-merge-refused", resolved.scope, `dispatch:commit-own-writes:${committed.refused.code}`);
            const state = endState({ ...resolved, loopRunId, next, act: halt, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
            await reportLine(report, state, { message: committed.refused.message }, parked);
            return state;
          }
          await narrate(`Refine phase complete — ${refined} ${refined === 1 ? "story" : "stories"} refined${committed.committed ? `; committed ${committed.sha}` : ""}.`);
          phase = "build";
          continue;
        }
        // EVERY READY MEMBER HAS BEEN HANDED BACK TO A PLAN. There is no act left to take, so the
        // walk returns rather than asking `work:next` a further time. `halted`, never `done`: a
        // range whose units were all handed to a planner is not a range anybody closed.
        if (exhausted === true) {
          if (parked.size && source.level() >= 1) return await haltOnStop(next, inFlightRef ?? next?.ref ?? resolved.scope);
          let halt;
          let details;
          if (parked.size && lastSetAside == null) {
            ({ act: halt, details } = await parkedEnd(next));
          } else {
            halt = decideReadySetExhausted({ ref: lastSetAside, cap: resolved.cap });
            details = { cap: resolved.cap, findings: await accumulatedRecord(ctx, halt.ref, loopRunId) };
          }
          const state = endState({
            ...resolved, loopRunId, next, act: halt,
            resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven,
          });
          await reportLine(report, state, details, parked);
          return state;
        }
        let act = decision.act;

        // A level at the tick head halts BEFORE any drive (ADR-003 §2), at the ref the tick would
        // have driven — the last driven ref when a level rose after its post-drive read, else the
        // offer's, else the scope.
        if (source.level() >= 1) return await haltOnStop(next, inFlightRef ?? next?.ref ?? resolved.scope);
        if (act.act === "halt" && act.ref == null) act = { ...act, ref: next?.ref ?? resolved.scope };
        if (resolved.autonomous && act.stop === "uat-gate") {
          await parkUat(act.ref, next.type, next.type === "story" ? uatCount(facts.tasks?.tasks ?? []) : null);
          continue;
        }
        const waitingOnPark = parked.size > 0 && act.stop === "dependency-blocked" && waitsOnlyOnParked(next, parked);
        if (parked.size && (act.act === "done" || waitingOnPark)) act = humanHalt();
        if (act.act === "done" || act.act === "halt") {
          const state = endState({
            ...resolved,
            loopRunId,
            next,
            act,
            resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration },
            driven,
          });
          const details = act.stop === "uat-gate"
            ? { humanSignoff: "required", itemType: next?.type }
            : act.stop === "dependency-blocked"
              ? { waitingOn: next?.waitingOn, skipped: next?.skipped }
              : act.stop === "unmapped-item-type"
                ? { itemType: next?.type }
                : {};
          await reportLine(report, state, waitingOnPark ? { waiting: [{ ref: next.ref, waitingOn: next.waitingOn }] } : details, parked);
          return state;
        }

        // ---- 209/03 (ADR-003) — a board conflict under the act's top-level ref halts BEFORE any gate,
        // drive or retry mint, so the halt leaves no run open; the cycle names what it holds ----
        const boardHalt = act.ref == null ? null : await boardConflictHalt?.(act.ref, ctx);
        if (boardHalt != null) {
          const state = endState({ ...resolved, loopRunId, next, act: boardHalt.act, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
          await reportLine(report, state, boardHalt.details, parked);
          return state;
        }
        // ---- 129/04 (ADR-001 §4) — A FRESH `gate` ACT IS HONOURED, not halted. The engine routes
        // an `in-review` story to the gate whatever `lastPhase` says (127's restart defect); the
        // shell runs validate + doctor and reads the RECORDED grade — `work:grade` WITHOUT `run`,
        // never a re-run — and routes on what the three say: clean → the `verify` drive, findings →
        // the existing review-gate decision and a `continue` re-drive. A `gate` act arriving for
        // any other status is still the unexpected act it always was. ----
        if (act.act === "gate" && next?.status === "in-review") {
          const gated = await freshGate(act.ref, { next, facts }, ctx, {
            input, narrate, reviewRounds, reviewBlockerCounts, cycles, resolved, reviewCap,
            pendingFixes, pendingGrades, loopRunId,
          });
          if (gated.halt != null) {
            const state = endState({ ...resolved, loopRunId, next, act: gated.halt.act, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
            await reportLine(report, state, gated.halt.details, parked);
            return state;
          }
          // The drive the gate decided travels the ordinary drive path below — one existing act
          // aimed at the story, not a second dispatch — with the fix and the grade already on
          // their maps, and the story's continue counter seeded at the cycle the gate was asked
          // with, so its re-drive is the cycle the engine named.
          act = gated.act;
        }
        // voice-vox-web 406 (2026-12-17) — a story still in-review after a verify that ended done was left
        // for the operator (its @manual rows need what only they hold): it waits for a human sign-off like a
        // @uat story, and the walk goes on. Re-driving verify only spent cycles and halted the milestone.
        if (resolved.autonomous && act.act === "drive" && act.phase === "verify" && next?.type === "story" && next?.status === "in-review") {
          const { runs = [] } = await invokeRegistered("work:run-status", { ref: act.ref }, ctx).catch(() => ({}));
          const lastVerify = runs.filter((run) => run?.brief?.loop?.phase === "verify").sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))).at(-1);
          if (lastVerify?.state === "done") {
            await parkUat(act.ref, next.type, uatCount(facts.tasks?.tasks ?? []));
            continue;
          }
        }
        // `gate` actions are otherwise produced after continue below; a fresh `work:next`
        // decision always starts at drive/halt/done.
        if (act.act !== "drive") {
          act = haltDecision("unmapped-item-type", next?.ref ?? resolved.scope, "unexpected-engine-act");
          const state = endState({ ...resolved, loopRunId, next, act, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
          await reportLine(report, state, { itemType: next?.type }, parked);
          return state;
        }
        // 229/08 (ADR-003 §2) — THE STEPS THE PLAN PLACES BEFORE THIS DRIVE settle first: a benchmark before
        // verify, then each approval of the step. A parked approval waits as a session's question does.
        await checkDirectPlan(act.ref, facts.plan, invokeRegistered, ctx);
        const boundary = await reviewBoundary(act, false);
        if (boundary) return boundary;
        if (act.phase === "build") await checkDecisions?.(ctx, act.ref, { choice: resolved.decisionReview });
        const stepped = await settleItemSteps(act, { facts }, bookkeeping, ctx, { ...ladderOptions, now: input.now });
        if (stepped != null) {
          if (stepped.parked != null && source.level() >= 1) return await haltOnStop(next, act.ref, null, [stepped.parked]);
          if (stepped.parked != null && resolved.autonomous) {
            park(stepped.parked);
            continue;
          }
          const state = endState({ ...resolved, loopRunId, next, act: stepped.halt.act, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
          await reportLine(report, state, stepped.halt.details, parked);
          return state;
        }
        // milestone 124 / story 01 — `let` rather than `const` from here to `cycles.set` below,
        // because the cycle-cap branch may REPLACE `act` with the plan hand-off the engine
        // returns, and every one of these is a fact ABOUT the act. Re-derived there, never
        // carried across: a continue's pending fix riding a refine drive is exactly the
        // "computed and then discarded on one branch" defect the contract names.
        let fix = act.phase === "build" ? pendingFixes.get(act.ref) ?? null : null;
        // 81/03 — the grade travels BESIDE the transport, read here and nowhere else. 129/04 — a
        // `verify` drive reads it too: the fresh gate (ADR-001 §4) puts the RECORDED grade there so
        // the verify run's brief carries it exactly as the cross to verify writes it.
        let pendingGrade = act.phase === "build" || act.phase === "verify" ? pendingGrades.get(act.ref) ?? null : null;
        // 81/02 — the declaration this drive's row will carry, resolved BEFORE the pending maps
        // are consumed below. It is written ONLY where a rubric is declared: an unconfigured
        // repository gains no byte (`54/ADR-002 §3`), which is the one thing the declaration
        // must not do.
        let gradeAbsent = act.phase === "build"
          && reconstructedFixes.has(act.ref)
          && declaredRubric(ctx.workspace?.config) != null
          ? "reconstructed-on-resume"
          : null;
        let key = `${act.ref}\0${act.phase}`;
        const priorCycle = cycles.get(key) ?? 0;
        let cycle = fix?.progressContinuation === true || (act.phase === "refine" && revising != null) ? Math.max(1, priorCycle) : priorCycle + 1;
        // 229/ADR-003 §5 — the step's own budget. An explicit `--cap` lifts it and never lowers it, as it
        // already does for the run's attempts and the member fuse (voice-vox-web 406, 2026-12-16: the halt
        // named `--cap` and the plan's copied default refused every raised resume).
        const stepCap = stepCapOf(facts, act.phase, resolved.cap, input?.cap);
        if (cycle > stepCap) {
          // milestone 124 / story 01 (ADR-005 §2) — THE SHELL ASKS INSTEAD OF DECIDING. This site
          // minted its own `cap-exhausted` halt and returned, which is how the range ended one
          // function away from a refine branch the engine already dispatches live today. It now
          // hands the engine the facts it holds — including its OWN `cycle` and `cap`, never the
          // engine's always-`undefined` one (124/ADR-006) — and performs the act it gets back.
          //
          // THE PLAN'S RE-ENTRY COUNT IS READ OFF THE MAP THAT ALREADY EXISTS, under
          // `${planRef}\0refine`, so the second bound needs no counter of its own and survives a
          // resume for free: the refine drive mints its run against the PLAN ref, and
          // `reconstructCycleCounts` rebuilds exactly that key from the records.
          const exhaustedRef = act.ref;
          const plan = loopPlanRef({ ref: exhaustedRef, type: next?.type, parent: next?.parent });
          const capDecision = decideCycleCapExhaustion({
            ref: exhaustedRef,
            type: next?.type,
            parent: next?.parent,
            phase: act.phase,
            cycle,
            cap: stepCap,
            scope: resolved.scope,
            planReEntries: cycles.get(`${plan}\0refine`) ?? 0,
          });
          if (capDecision.act === "halt") {
            // THE STOP-AND-FLAG, WITH SOMETHING FLAGGED (54/03, ADR-008 §4). This site reported a
            // hardcoded `findings: []` — the loop tried its bounded number of times, failed to
            // close, and then threw away the only account of what it could not close. Nothing was
            // graded in THIS iteration (no build ran yet), so there is no trailing grade: the
            // record is the union over the runs this loop already minted.
            const halt = { ...capDecision, ref: capDecision.ref ?? exhaustedRef };
            const state = endState({ ...resolved, loopRunId, next, act: halt, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
            await reportLine(report, state, { cap: resolved.cap, findings: await accumulatedRecord(ctx, exhaustedRef, loopRunId) }, parked);
            return state;
          }
          // THE HAND-OFF. The unit is set aside for the rest of this invocation and the act
          // becomes the plan's refine drive, which then travels the ordinary drive path below —
          // one existing act aimed at a different ref, not a new act kind and not a second
          // dispatch. Every fact ABOUT the act is re-derived for the act that will actually run;
          // the exhausted unit's own status is not written here, and its build cycles are not
          // reset (ADR-005 §6: a cap an agent's action can clear is not a cap).
          setAside.add(exhaustedRef);
          lastSetAside = exhaustedRef;
          act = capDecision;
          fix = null;
          pendingGrade = null;
          gradeAbsent = null;
          key = `${act.ref}\0${act.phase}`;
          cycle = act.cycle;
        }
        cycles.set(key, cycle);
        inFlightRef = act.ref;
        const declaration = declarationFor({ ...resolved, loopRunId, phase: act.phase, cycle, startedAt });
        if (act.phase === "build") {
          completedBuilds.delete(act.ref);
          pendingFixes.delete(act.ref);
          // The grade and the reconstruction marker are consumed with the fix they belong to —
          // one drive spends one pending re-drive, whichever map the fact rode in.
          pendingGrades.delete(act.ref);
          reconstructedFixes.delete(act.ref);
        }
        if (act.phase === "verify") pendingGrades.delete(act.ref);
        // A valid claim explicitly supplied for this continue's eventual gate is
        // persisted with the run before that gate executes. If the gate admits a
        // further re-drive and the process is interrupted before it starts, resume
        // can reconstruct the already-admitted pending fix without asking again.
        const gateBlockerClaims = act.phase === "build"
          ? reviewClaimsFor(input, act.ref, reviewRounds.get(act.ref) ?? 0)
          : undefined;
        const gateBlockerClaim = gateBlockerClaims?.[0];
        let gradeBaseline = null;
        if (act.phase === "build" && declaredRubric(ctx.workspace?.config) != null) {
          gradeBaseline = gradeBaselines.get(act.ref) ?? readGradeBaseline(resolved.resume.runs, act.ref) ?? null;
          if (gradeBaseline == null) {
            // THE SEQUENTIAL BASELINE IS PER STORY, ON THE PRIMARY (129/ADR-003 §5): measured
            // through the ladder's one measurer, keyed by ref, with no `baseCommit` — the shipped
            // line, byte-identical. The per-base-commit baseline is the wave's (`src/loop/wave.mjs`).
            const priorDrives = resolved.resume.runs.filter((run) => run?.itemRef === act.ref && run?.brief?.loop?.phase === "build").length;
            const taken = await measureGradeBaseline(act.ref, ctx, { now: input.now, priorDrives });
            if (taken != null) {
              gradeBaseline = taken.baseline;
              await narrate(
                `Baseline work:grade ${act.ref} — ${taken.baseline.failures.length} failing case(s) inherited, ${taken.measured.cases.total} case(s) measured`
                + `${priorDrives > 0 ? ` (taken after ${priorDrives} prior drive(s) of this story — its own earlier reds are excluded too)` : ""}.`,
              );
            }
          }
          if (gradeBaseline != null) gradeBaselines.set(act.ref, gradeBaseline);
        }
        const brief = runBrief(declaration, {
          admittedBlockerClaim: fix?.blocker,
          admittedBlockerClaims: fix?.blockers,
          admittedBlockerCount: fix?.blockerCount,
          gateBlockerClaim,
          gateBlockerClaims,
          progress: progressStates.get(act.ref),
          progressContinuation: fix?.progressContinuation === true,
          // THE DURABLE RECORD, AT THE SEAM THAT ALREADY WRITES THE LOOP DECLARATION (ADR-008
          // §3): the grade that caused this re-drive rides the brief of the run it re-drove.
          // Absent on a first cycle and on any resumed re-drive whose grade this process never
          // took — an honest absence, never a fabricated entry.
          //
          // 81/03 — READ FROM ITS OWN MAP. This is the one place the pending grade is read, and
          // `ctx.loopDrive.fix` is never its carrier.
          grade: pendingGrade,
          gradeBaseline,
        });
        if (facts.plan?.direct) brief.deliveryRevision = facts.plan.revision;
        const roundBaseline = act.phase !== "build"
          ? null
          : typeof ctx.readChangeBaseline === "function"
            ? await ctx.readChangeBaseline(ctx.workspace.projectRoot)
            : await readBuildBaseline(ctx.workspace.projectRoot);
        const changeBaseline = act.phase !== "build"
          ? null
          : fix?.changeBaseline ?? (typeof roundBaseline === "string" ? roundBaseline : roundBaseline?.tree ?? null);
        const progressBaseCommit = typeof roundBaseline === "object" ? roundBaseline?.commit ?? null : null;
        // 222/02 — a build's review is judged from this baseline, so it rides the build's own record.
        // 229/08 — `lenses` tells the build's session the loop moves it to in-review once every lens is clean.
        const lenses = act.phase === "build" ? buildLenses(next?.type, facts.plan, resolved) : [];
        if (lenses.length > 0) brief.codeReview = { ...(changeBaseline != null ? { changeBaseline } : {}), lenses };

        let retryRecord = null;
        const retryKey = phaseRetryKey(act.ref, act.phase);
        let resumedLineage = compatiblePhaseRetry(resumeRetries.get(retryKey), act.phase, declaration.execution);
        let resumeDeadline = null;
        if (resumedLineage) {
          try {
            resumeDeadline = decideScheduleToClose({
              elapsedMs: budgetElapsedMs({
                runs: resolved.resume.runs,
                record: resumedLineage.prior,
                stalenessMs,
                now: input.now ?? new Date().toISOString(),
              }),
              ceilingMs: scheduleToCloseMs,
            });
          } catch {
            // As the retry below does for an unexplained refusal: drop the lineage and ask again.
            resumeRetries.delete(retryKey);
            continue;
          }
        }
        // voice-vox-web 406 (2026-12-17) — the operator's own resume is the go-ahead past a spent
        // schedule-to-close: the exhausted lineage stays on record for triage and the phase starts a fresh
        // run, instead of halting on the same budget again. The loop's own repair-resume still halts on it.
        if (resumeDeadline?.act === "halt" && input?.resume === true && input?.repairResume !== true) {
          await narrate(`${act.ref} — ${act.phase} spent its ${Math.round(resumeDeadline.ceilingMs / 60000)}-minute budget on run ${resumedLineage.prior.runId}; that lineage is kept for triage and a fresh run starts.`);
          resumeRetries.delete(retryKey);
          resumedLineage = null;
        }
        if (resumedLineage) {
          try {
            if (resumeDeadline.act === "halt") {
              const halt = { ...resumeDeadline, ref: act.ref };
              const state = endState({ ...resolved, loopRunId, next, act: halt, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
              await reportLine(report, state, { deadline: halt.deadline, ceilingMs: halt.ceilingMs, elapsedMs: halt.elapsedMs, disposition: halt.disposition }, parked);
              return state;
            }
            const resumed = await transitionRunStart(
              resumedLineage.item,
              {
                mode: "retry",
                runId: resumedLineage.prior.runId,
                maxAttempts: resolved.cap,
                brief,
                node: meshNodeIdOf(ctx.workspace.config),
                now: input.now,
              },
              transitionOptionsFor(ctx),
            );
            retryRecord = resumed.record;
            // AFTER the store admits the mint, never before it: a retry the store refuses
            // (`not-retryable`, `retry-parked`, `attempts-exhausted`) must not announce itself.
            await narrate(`Resumed ${act.ref} — attempt ${resumed.record.attempt} of ${resolved.cap} on run ${resumed.record.runId}.`);
            resumeRetries.delete(retryKey);
          } catch (error) {
            const stop = storeStop(error);
            if (stop != null) {
              stop.ref = act.ref;
              const state = endState({ ...resolved, loopRunId, next, act: stop, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
              await reportLine(report, state, {
                readyAt: error.readyAt,
                attempt: resumedLineage.prior.attempt,
                failureReason: resumedLineage.prior.failureReason,
                sessionId: resumedLineage.prior.sessionId,
              }, parked);
              return state;
            }
            resumeRetries.delete(retryKey);
            continue;
          }
        }
        // THE ACT LINE — printed at the one place a multi-hour wait begins. `drivePhase` mints the
        // run and then awaits the PTY session; every fact worth reading is already in scope here.
        await narrateSessions();
        await narrate(`Driving ${act.ref} — ${act.phase}, cycle ${cycle} of ${resolved.cap}, ${resolved.level}.`);
        let phaseRun = await drivePhase({ ref: act.ref, phase: act.phase, cycle, declaration, brief, retryRecord, fix, gradeAbsent, changeBaseline, progressBaseCommit, all: act.all === true, autonomous: declaration.autonomous, now: input.now }, ctx);
        // 130/02 (ADR-003 §3, §7) — THE INTERRUPT PATH ALWAYS SETTLES. The order after a drive is
        // settle → interrupt → needs-input → retry: a drive that ended on its own settles as it
        // ended, a drive the source cancelled settles `cancelled`, and only then is the source
        // read. The early return that stood here before the settle is what left 129/04's run
        // `running` with the driver's observation discarded — the leaked non-terminal row the
        // dedup guard walls the next mint on (20/ADR-006).
        phaseRun = await settleDriven(phaseRun, ctx, { now: input.now, narrate });
        driven.push(drivenRow(phaseRun));
        await source.poll();
        if (source.level() >= 1) return await haltOnStop(next, act.ref, phaseRun);

        if (phaseRun.outcome.outcome === "needs-input") {
          // 131/03 (ADR-001 §1(b), ADR-004 §3) — THE PRIMARY DRIVE WAITS IN THIS PROCESS and resumes the
          // same run with the answer; only a park halts, on the question. The re-drive is a closure
          // over this site's own drive, so no new drive site appears.
          const waited = await awaitAnswer(phaseRun, {
            ...ask.site,
            drive: (answer) => drivePhase({ ref: act.ref, phase: act.phase, cycle, declaration, brief, retryRecord: phaseRun.record, answer, gradeAbsent, changeBaseline, progressBaseCommit, all: act.all === true, autonomous: declaration.autonomous, now: input.now }, ctx),
            ref: act.ref,
            phase: act.phase,
            item: phaseRun.item,
            cwd: ctx.workspace.projectRoot,
          }, ask.deps);
          if (waited.parked != null) {
            if (source.level() >= 1) return await haltOnStop(next, act.ref, phaseRun, [waited.parked]);
            if (resolved.autonomous) {
              park(waited.parked);
              continue;
            }
            const questionHalt = parkedHalt([waited.parked], haltDecision);
            const state = endState({ ...resolved, loopRunId, next, act: questionHalt.act, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
            await reportLine(report, state, questionHalt.details, parked);
            return state;
          }
          phaseRun = await settleDriven(waited.phaseRun, ctx, { now: input.now, narrate });
          driven.push(drivenRow(phaseRun));
          await source.poll();
          if (source.level() >= 1) return await haltOnStop(next, act.ref, phaseRun);
        }

        {
          const retried = await retryUntilTerminal(phaseRun, {
            drive: (retryRecord, answer = null) => drivePhase({ ref: act.ref, phase: act.phase, cycle, declaration, brief, retryRecord, fix, answer, gradeAbsent, changeBaseline, progressBaseCommit, all: act.all === true, autonomous: declaration.autonomous, now: input.now }, ctx),
            ref: act.ref,
            phase: act.phase,
            brief,
          }, bookkeeping, { ...ladderOptions, now: input.now, ...(facts?.plan?.caps?.[act.phase] != null ? { cap: stepCapOf(facts, act.phase, resolved.cap, input?.cap) } : {}) });
          phaseRun = retried.phaseRun;
          // A park the ladder handed back (task 01, ruling 8) is the shell's to name: the stop when one
          // stands, the question otherwise — through the ladder's own halt below.
          if (retried.parked != null) {
            if (source.level() >= 1) return await haltOnStop(next, act.ref, phaseRun, [retried.parked]);
            if (resolved.autonomous) {
              park(retried.parked);
              continue;
            }
            retried.halt = parkedHalt([retried.parked], haltDecision);
          }
          if (retried.halt != null) {
            const state = endState({ ...resolved, loopRunId, next, act: retried.halt.act, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
            await reportLine(report, state, retried.halt.details, parked);
            return state;
          }
          // The ladder returns to this shell on a level it read after an attempt it settled (ADR-003
          // §7 at the retry site): the halt names that attempt's run.
          if (source.level() >= 1) return await haltOnStop(next, act.ref, phaseRun);
        }

        if (phaseRun.outcome.outcome !== "done") continue;
        const checkpoint = await reviewBoundary(act, true);
        if (checkpoint) return checkpoint;
        // REFINE's tally — what the phase's closing line reports and what decides whether the
        // loop has own writes to commit before the lanes are cut.
        if (phase === "refine" && act.phase === "refine") refined += 1;

        if (resolved.autonomous && act.phase === "verify" && next?.type === "story" && hasUat(facts.tasks?.tasks ?? [])) {
          await parkUat(act.ref, next.type, uatCount(facts.tasks.tasks));
          continue;
        }
        if (act.phase === "build") {
          // THE LADDER, EXTRACTED (129/04, ADR-008 §3): grade delta, sampler, review gate, the
          // bookkeeping maps and the cross to verify live in `src/loop/cycle.mjs` and run here
          // against the PRIMARY workspace with `crossToVerify: true` — byte-identical under
          // `sequential`. A halt is returned, never printed there: this shell prints the account.
          const settled = await settleStoryCycle(phaseRun, bookkeeping, ctx, {
            ...ladderOptions,
            // 229/04 — a held run (a joint-gated range member) stops at review: no cross to verify.
            crossToVerify: resolved.holdVerify !== true,
            now: input.now,
            next,
            facts,
            gradeBaseline: gradeBaselines.get(act.ref) ?? null,
          });
          // The cross to verify is the third drive site (ADR-003 §7): its settled run is read here
          // against the source before the ladder's own halt, so an interrupt over a `needs-input`
          // verify names the session, and a cancelled verify names its run.
          await source.poll();
          if (source.level() >= 1) return await haltOnStop(next, act.ref, settled.verified ?? null, settled.parked == null ? null : [settled.parked]);
          if (resolved.autonomous && settled.parked != null) {
            park(settled.parked);
            continue;
          }
          if (resolved.autonomous && settled.halt?.act.stop === "uat-gate") {
            await parkUat(act.ref, "story", settled.halt.details.uatCount);
            continue;
          }
          if (settled.next === "halt") {
            const state = endState({ ...resolved, loopRunId, next, act: settled.halt.act, resumable: { stranded: resolved.resume.stranded, lastDeclaration: resolved.resume.lastDeclaration }, driven });
            await reportLine(report, state, settled.halt.details, parked);
            return state;
          }
        }
      }
    } finally {
      source.stop();
    }
    };
    const state = await walk();
    await suppliedCtx.onLoopEnd?.({ ...end, act: end.act ?? state?.act ?? null, level: state?.level ?? end.level, halt: report.lastHalt ?? null });
    return state;
  }

  function renderLoopState(state) {
    // 143/00 (ADR-001 §4) — a read-only door's answer for a backlog slug, read by the key only it carries.
    if (typeof state?.wouldPromote === "string") {
      return `${state.wouldPromote} — a backlog item: \`aof work loop ${state.wouldPromote}\` would promote it to the stream's tail, then loop at its number. Nothing was written.`;
    }
    // 191/04 (ADR-005 §2) — the start's one line, read by the key only it carries.
    if (state?.requested === true) return `${state.scope} — start requested: the supervisor starts a new supervised loop on its next poll. ${state.path}`;
    // 131/11 (ADR-009 §6) — the hand-off's one line, read by the key only it carries.
    if (state?.handedOff === true) {
      return `${state.scope} — handed to the supervisor: it resumes loop ${state.loopRunId} (aof work resume) on its next poll. ${state.path}`;
    }
    // 130/02 (ADR-002 §5) — the stop's one line: the document `stopLoopCommand` answered, read by
    // the key only it carries.
    if (typeof state?.request === "string") {
      return `${state.scope} — stop requested (${state.request}) for loop ${state.loopRunId}, ${state.live === true ? "live" : "not live"}. ${state.path}`;
    }
    if (state.act.act === "done") return `${state.scope} — loop done.`;
    if (state.act.act === "halt") return permissionHaltLine(state) ?? `${state.scope} — halted on ${state.act.stop} at ${state.act.ref ?? state.scope} (producer ${state.act.producer ?? "unknown"}). Resume with: ${loopResumeCommand(state)}`;
    const target = state.act.ref ? ` ${state.act.ref}` : "";
    const phase = state.act.phase ? ` ${state.act.phase}` : "";
    return `${state.scope} — ${state.level}, cap ${state.cap}: ${state.act.act}${phase}${target}. ${codeReviewLine(state.codeReview ?? null, state.sessions)}${state.decisionReview ? " " + decisionReviewLine(state.decisionReview) : ""}${state.benchmark == null ? "" : ` Benchmark: ${state.benchmark.command}.`}${state.autonomous === true ? " Autonomous: decisions settled from evidence." : ""}`;
  }

  // loopResumeCommand(state) — the command a halt tells the operator to run next. A run that has
  // spent its attempts halts `run-store:attempts-exhausted`, and a bare `--resume` re-reads the
  // same exhausted run and halts again at once (language-tutor 03, 2026-09-27: twice, 12 seconds
  // apart). Only a raised ceiling admits another attempt, and an explicit `--cap` wins on resume and
  // becomes the retry's `maxAttempts`, so that halt names the one-more override. A plan re-entry
  // halt is the same shape: its count is rebuilt from the run records on resume, so a bare resume
  // trips it again at once (voice-vox-web 406, 2026-12-16), and only a raised `--cap` re-enters. The
  // raised cap lifts a step's plan budget too (`stepCapOf`).
  const RAISED_CAP_PRODUCERS = new Set(["run-store:attempts-exhausted", "engine:plan-re-entry>=cap"]);
  function loopResumeCommand(state) {
    const resume = `aof work resume ${state.scope}`;
    const exhausted = RAISED_CAP_PRODUCERS.has(state.act?.producer) && Number.isSafeInteger(state.cap);
    return exhausted ? `${resume} --cap ${state.cap + 1}` : resume;
  }

  // The halt's remedy for the announcement: a halt a bare `--resume` cannot clear names the raised
  // ceiling, because the announcement's own resume line is that bare `--resume`.
  function loopHaltRemedy(state) {
    if (!RAISED_CAP_PRODUCERS.has(state.act?.producer) || !Number.isSafeInteger(state.cap)) return null;
    const spent = state.act.producer === "engine:plan-re-entry>=cap"
      ? `The plan was re-entered all ${state.cap} times`
      : `The run spent all ${state.cap} attempts`;
    return `${spent}, so a bare aof work resume halts again. Run: ${loopResumeCommand(state)}`;
  }

  const loopCommand = {
    id: "work:loop",
    input: {
      type: "object",
      properties: {
        scope: { type: "string" },
        level: { type: "string" },
        cap: { type: "number" },
        reviewClaims: { type: "array" },
        dryRun: { type: "boolean" },
        // 126/00 ADR-002 §6 — the flag lands in three places or it does not exist: this closed
        // schema, `cli.spec.flags` and `cli.argv`. The ratchet is its direction: silence is the
        // behaviour that has to be asked for, so there is no `--verbose` anywhere.
        quiet: { type: "boolean" },
        // 126/02 ADR-004 §5-§6 — the supervision opt-in, in the same three homes every flag lands in.
        supervised: { type: "boolean" },
        // 229/05 (ADR-006 §3, FF-22905) — `stop`, `resume`, `reclaim`, `handOff` and `startHandOff` are gone from this
        // descriptor with no alias: `aof work stop`, `aof work resume [--reclaim] [--hand-off]` and `aof work start
        // --hand-off` are the lifecycle's verbs. The body still reads `resume`/`reclaim`, which `aof work resume` hands it.
        // 141 — the effort every driven session thinks at, in the same three homes. 143/03 — repeatable,
        // so a list; a string from an older caller is still read as one value.
        thinking: { type: ["array", "string"] },
        // 143/03 ADR-004 §1 — the per-phase model and effort, in the same three homes.
        model: { type: ["array", "string"] },
        runtime: { type: ["array", "string"] },
        // 143/01 ADR-002 §2 — the refine mode for this run, in the same three homes.
        refine: { type: "string" },
        autonomous: { type: "boolean" },
        // 147/00 R1 — repair off for this run, in the same three homes.
        noRepair: { type: "boolean" },
        noDecisionReview: { type: "boolean" },
        noCodeReview: { type: "boolean" },
        // 229/04 — stop each item at built-and-reviewed: a range's joint gate stands between review and verify.
        holdVerify: { type: "boolean" },
      },
      required: ["scope"],
      additionalProperties: false,
    },
    // The registered run is the byte-identical read-only probe (FF-5304); the executing form is the `cli.launch`
    // body. 229/05 — the stop it once dispatched to is `aof work stop`. 129 gate (2026-09-22): `async`, because the
    // command-core contract pins every `run` as an AsyncFunction.
    run: async (input, ctx) => probeLoop(input, ctx),
    cli: {
      route: ["work", "loop"],
      spec: {
        usage: "aof work loop <driver|NN-MM|backlog-slug|backlog-path> [--level L1|L2|L3] [--cap N] [--review-claims JSON] [--dry-run] [--quiet] [--supervised] [--autonomous] [--model [PHASE=][MODEL][:EFFORT]]... [--thinking [PHASE=]LEVEL]... [--refine per-story|whole_item] [--no-repair] [--no-code-review] [--no-decision-review] [--hold-verify] [--json]",
        flags: {
          level: { type: "string", description: "loop level (L1 report-only, L2 assisted, or L3 unattended when its computed gate passes)" },
          cap: { type: "string", description: "override the per-(ref, phase) drive ceiling" },
          reviewClaims: { type: "string", description: "JSON structured blocker claims keyed by ref and completed review rounds" },
          dryRun: { type: "boolean", description: "render the read-only probe instead of entering the loop" },
          quiet: { type: "boolean", description: "silence the in-flight progress lines; the terminal account is printed unchanged" },
          supervised: { type: "boolean", description: "declare this loop supervised, so a restarted node relaunches it; off by default" },
          thinking: { type: "string", repeatable: true, description: "repeatable: [PHASE=]LEVEL — the effort a phase's sessions think at (low, medium, high, xhigh, max; extra-high is xhigh); with no PHASE= it overrides every phase for this run (refine, build, verify; never code-review), and a resume inherits it. code-review=LEVEL sets code review's effort only when code review is on" },
          model: { type: "string", repeatable: true, description: "repeatable: [PHASE=][MODEL][:EFFORT] — the model (and effort) a phase's sessions run on, every phase when no PHASE= is given (refine, build, verify); overrides the configured per-phase session model and effort for this run, and a resume inherits it. code-review=MODEL[:EFFORT] turns code review on for this run; an unphased value never does" },
          autonomous: { type: "boolean", description: "settle phase decisions from evidence and ask only when completely blocked; a resume inherits this choice" },
          refine: { type: "string", description: "per-story (one story's contract per refine drive) or whole_item / whole-item (a milestone's break-down drive authors every contract in one session); overrides work.loop.refine, and a resume inherits it" },
          noRepair: { type: "boolean", description: "do not hand a halt to a repair session (every stop but uat-gate, session-needs-input, operator-interrupt, retry-parked and deadline-exhausted is handed over by default); stop for the operator instead. work.loop.repair: false is the standing form" },
          noDecisionReview: { type: "boolean", description: "suppress automatic decision review for this run while keeping the obligation. --model decision-review=MODEL[:EFFORT] enables review" },
          noCodeReview: { type: "boolean", description: "turn a configured code review (work.agents.codeReview) off for this run; a resume keeps it off" },
          holdVerify: { type: "boolean", description: "stop at built-and-reviewed and drive no verify: how aof work start holds the members of a joint gate until it is approved" },
        },
      },
      argv: (positionals, options) => ({
        scope: positionals[0],
        ...(options.level != null ? { level: options.level } : {}),
        ...(options.cap != null ? { cap: Number(options.cap) } : {}),
        ...(options.reviewClaims != null ? { reviewClaims: JSON.parse(options.reviewClaims) } : {}),
        ...(options.dryRun === true ? { dryRun: true } : {}),
        ...(options.quiet === true ? { quiet: true } : {}),
        ...(options.autonomous === true ? { autonomous: true } : {}),
        ...(options.supervised === true ? { supervised: true } : {}),
        ...(options.thinking !== undefined ? { thinking: options.thinking } : {}),
        ...(options.model !== undefined ? { model: options.model } : {}),
        ...(typeof options.refine === "string" ? { refine: options.refine } : {}),
        ...(options.noRepair === true ? { noRepair: true } : {}),
        ...(options.noDecisionReview === true ? { noDecisionReview: true } : {}),
        ...(options.noCodeReview === true ? { noCodeReview: true } : {}),
        ...(options.holdVerify === true ? { holdVerify: true } : {}),
      }),
      // 130/02 (ADR-002 §1) — a `--stop` stays on the probe side exactly as `--dry-run` does: it
      // never enters the foreground body, never installs the diag recorder, never reaches a PTY.
      // It prints through `render`.
      launch: (options) => options.dryRun === true
        ? null
        : (input, faceCtx) => {
          // The EXIT-REASON recorder (2026-09-11, `src/loop-diag.mjs`) — installed HERE, at the
          // one seam only an operator's foreground loop reaches: never by the `--json` probe,
          // never by `runLoopBody` (tests drive it in-process), never by a daemon. Two loops died
          // silently in one afternoon, after the driver's own kill of a finished session, and
          // nothing was listening; this is what listens. On by default while that is being
          // debugged; `AOF_LOOP_DIAG=0` opts out. It tees stdout and stderr into its log and
          // announces the log's path on stderr, so the printer below stays the one it was.
          const diag = installLoopDiagnostics({ argv: process.argv.slice(2) });
          // 229 verify F-02 — a range member's loop hands its final act, remedy included, back through the named file.
          const resultFile = process.env[MEMBER_RESULT_ENV];
          delete process.env[MEMBER_RESULT_ENV];
          let rawAct = null;
          return runLoopLaunch(input, {
            executionHandoff: decodeExecutionHandoff(process.env.AOF_MESH_EXECUTION, sessions.resolveExecutionResume),
            // 131/03 — this invocation's own log, which the death report of the loop it resumes skips.
            diagLogPath: diag?.logPath ?? null,
            // The machine's boot instant, read at THIS seam alone: a resume after a restart reclaims at once.
            hostBootedAtMs: hostBootedAtMs(),
            config: faceCtx.options.config,
            // THE SEQUENTIAL DRIVE IS A CHILD PROCESS (2026-09-24): the loop's own process hosts no
            // PTY on any path, so the console-scoped kill of a finished session can only take a
            // child down — the refine loop that died twice in one day at `pty-released`.
            spawnPhaseDrive: spawnLaneDrive,
            // THE SESSION STOP, BRACKETED (2026-09-12): the driver reports each step of ending a
            // session — stop requested, tree terminated, pty released, exit confirmed — into the
            // same log as the exit reasons, so a death inside that sequence names its line.
            ...(diag == null ? {} : {
              agentSessionDriverOptions: {
                onSessionStop: (event) => diag.write("driver", JSON.stringify(event)),
              },
            }),
            // The launcher seam's own printer — the ONE console.log in this module, and
            // the reason `commands/loop.mjs` is a declared `cli.launch` printer rather
            // than a core that prints (m42 PRINTERS category 2).
            report: (line) => console.log(line),
            onLoopEnd: (end) => { rawAct = end.act; },
          }).then((state) => writeMemberResult(resultFile, state, rawAct));
        },
      render: renderLoopState,
      json: (result) => result,
    },
  };

  return Object.freeze({
    DOCTOR_GATE_CODES,
    LOOP_FIX_TRANSPORT_KEYS,
    PHASE_LOOPS,
    SHELL_LOOP_ID,
    admitResumeBuildRun,
    admittedDoctorFindings,
    applyGradeBaseline,
    failingCountFromGrade,
    fixTransport,
    gradeFindings,
    gradeRoute,
    gradeStopCode,
    gradeStopProducer,
    gradeSummary,
    loopCommand,
    mergeGateFindings,
    readGradeBaseline,
    recordBuildProgress,
    renderLoopState,
    runLoopBody,
    runLoopLaunch
  });
}
