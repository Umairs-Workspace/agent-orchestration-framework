// src/loop/cycle.mjs — THE PER-STORY POST-DRIVE LADDER, EXTRACTED (milestone 129 / story 04;
// ADR-008 §3, ADR-003 §2).
//
// What lived inline in `runLoopBody` after a completed `continue` drive — the grade delta
// against the baseline, the progress sampler, the review gate and its rounds, the four
// bookkeeping maps (`pendingFixes`, `pendingGrades`, `progressStates`, `reviewRounds`) and the
// cross to `verify` — is `settleStoryCycle` here, parameterised by the WORKSPACE it grades in
// (`ctx.workspace`) so the wave (`wave.mjs`) can run it per lane with a lane workspace while the
// shell runs it with the primary and `crossToVerify: true`. Under `sequential` every
// observable of the loop is byte-identical; the standing loop suites are the proof.
//
// WHAT STAYS IN THE SHELL, BY RULING (129/04, 2026-09-13): the gate ladder (`invokeGateLadder`,
// `DOCTOR_GATE_CODES`), `haltDecision`, and the git helpers (`readBuildBaseline`,
// `readChangeUnderReview`) — they reach this module through the options bag and are never
// re-spelled here. FF-12902 (05) makes `child-drive.mjs` the ONLY family module that reaches
// `node:child_process`; this one spawns nothing and touches no git.
//
// `narrate` and `report` are PARAMETERS, never a second printer: nothing here reaches
// `console.log`, `console.error` or `process.stdout` (task 00's narration scenario, and
// FF-12602's needle scan extended over the family). A caller that injects one collector
// receives every line this module prints.

import {
  // 222/02 — the independent code review: whether it is on, what the records say is owed, and what a
  // complete verdict earns.
  decideCodeReviewOwed,
  decideCodeReviewVerdict,
  decideLoop,
  decideLoopProgress,
  decideReviewGate,
  decideScheduleToClose,
  isReviewBlockerClaim,
  isWholeItemCascade,
  lineageElapsedMs,
  sessionLendFor,
  // 147 — the hand-over decision over a halt, asked by `repairLaneHalt` below.
  decideHaltRepair,
  loopScopeIncludes,
  mapStoreRefusal,
  retryLineage,
  runDeadlinePolicy,
} from "./engine.mjs";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { MAX_REVIEW_ROUNDS, benchmarkFromConfig, driveDeadlineMs, loopBoundsFromConfig, executionForPhase } from "@aof/contracts/loop-bounds";
import { APPROVAL_CHOICES, CODE_LENS, PLAN_STEP_NAMES, SECURITY_LENS, approvalAnswer, approvalQuestion, itemStepsBefore, lensRuns, buildLenses, checkDirectPlan } from "./plan-steps.mjs";
import { processAwakeClock } from "@aof/foundation/awake-clock";

// Core supplies application services; creating this interface starts no work.
export function createStoryCycle({
  items,
  childDrive,
  asks,
  askRequests,
  progress,
  grading,
  briefs,
  gradeCommand,
  locks,
  placement,
  runs,
  transitions,
  diagnostics,
  spend,
  benchmarks = {},
  invoke
}) {
  const { resolveItemExact, requireLocalCheckout } = items;
  const { LANE_CANCEL_GRACE_MS, childDriveOutcome, loopFixFilePath, loopRepairFilePath, loopReviewFilePath } = childDrive;
  const { askContext, askEnvFor, askFileFor, awaitAnswer, liveOwnerHolds, parkedHalt, reenterStandingAsks, runsBehindAsk, standingAsk, sweepStaleAsks } = asks;
  const { readAsk } = askRequests;
  const { appendProgressSample, decideBuildProgress, evaluateProgressPolicy, readProgressSamples, sampleWorktreeProgress } = progress;
  const { ADVISORY_CODES, GRADE_CODES, GRADE_VERDICTS, boundGradeFailures } = grading;
  const { PHASE_BRIEF_MAX_CHARS } = briefs;
  const { declaredRubric } = gradeCommand;
  const { lockContextFor } = locks;
  const { meshNodeIdOf } = placement;
  const { isStale, parseResumeAfter, readRuns, recordReviewResult } = runs;
  const { transitionRunComplete, transitionRunStart } = transitions;
  const { reportDegrade } = diagnostics;
  const { settleSpendFromTranscript } = spend;
  // 229/08 — the bounded child process a plan's benchmark runs on; a suite hands `ctx.spawnBenchmark`.
  const { spawnBenchmark = null } = benchmarks;
  if (typeof invoke !== "function") throw new TypeError("createStoryCycle: invoke is required");
  // 2026-11-12 — the loop process's awake clock, started with the cycle so it is ticking before any
  // attempt it settles: a suspend it sees inside an attempt is stamped on the record at settle.
  const awakeClock = processAwakeClock();

  const NO_PRINT = () => {};

  // Deferred by design, exactly as the shell defers it: command-core registers the loop, so a
  // static import back into it would close the registry ring. `ctx.invokeRegistered` is the
  // family's one injectable invoke seam — a suite scripting `work:grade` / `work:validate` /
  // `work:doctor` answers for a lane hands it in the way it hands in `spawnLaneDrive`.
  async function invokeRegistered(id, input, ctx) {
    if (typeof ctx?.invokeRegistered === "function") return await ctx.invokeRegistered(id, input, ctx);
    // The application supplies the shared registry invocation.
    return await invoke(id, input, ctx);
  }

  // Foreign-node admission belongs to the loop/door that knows WHERE the prior run
  // happened. The executor receives either an admitted local run or null and never
  // makes a node-placement decision of its own (m53/FF-5303).
  function admitResumeBuildRun(buildRun, currentNode) {
    const runNode = typeof buildRun?.node === "string" && buildRun.node.length > 0 ? buildRun.node : null;
    if (runNode == null) return buildRun ?? null;
    return typeof currentNode === "string" && currentNode.length > 0 && currentNode === runNode
      ? buildRun
      : null;
  }

  // 81/01 — THE GRADE AS IT IS WRITTEN, wherever the loop writes one.
  //
  // `compileGrade`'s record is unchanged and still carries the runner's failures WHOLE — that
  // is what `aof work grade <ref> --json` reports and where the complete truth belongs. What
  // crosses into a durable record, a report line or a maker's prompt is this projection, and it
  // is bounded: three writers with no bound and one reader with one is the bound in the only
  // place it does not matter, because a human can stop reading and a run record cannot.
  //
  // THE RECORD'S KEY SET DOES NOT MOVE. The truncation statement rides INSIDE `failures`, as
  // its own `{ truncation }` entry, so `brief.grade` gains no key, the run record gains no
  // top-level key, and a reader tells the statement from a runner-emitted case by a KEY rather
  // than by parsing prose. A payload that already fits is returned unchanged.
  function writtenGrade(grade) {
    if (grade == null || typeof grade !== "object") return grade;
    const bounded = boundGradeFailures(grade.failures, { maxChars: PHASE_BRIEF_MAX_CHARS });
    return bounded.truncated ? { ...grade, failures: [...bounded.failures] } : grade;
  }

  // THE DURABLE GRADE RECORD RIDES THIS BAG, AND NOTHING ELSE MOVES (54/03, ADR-008 §3).
  // `brief.grade` is written through the ONE seam that already writes `brief.loop` —
  // `transitionRunStart`'s `edge.brief` — so the run store and the transition seam are passed
  // THROUGH and not edited: no new key, no new state, no new transition. The bag already
  // carries sibling keys from independent producers (`brief.review`, `brief.progress`,
  // `brief.assignmentId`); this is one more.
  //
  // 129/04 (ADR-003 §1, ADR-004 §2) — `gradeBaseline.baseCommit` and `lane` are ADDITIVE: a
  // baseline measured per base commit carries the sha it was measured at, and a lane run names
  // its worktree, branch and base. A `sequential` brief carries neither key and is byte-identical.
  function runBrief(declaration, {
    admittedBlockerClaim,
    admittedBlockerClaims,
    admittedBlockerCount,
    gateBlockerClaim,
    gateBlockerClaims,
    progress,
    progressContinuation = false,
    grade = null,
    gradeBaseline = null,
    lane = null,
    wave = null,
    codeReview = null,
  } = {}) {
    const review = {
      ...(isReviewBlockerClaim(admittedBlockerClaim) ? { admittedBlockerClaim } : {}),
      ...(Array.isArray(admittedBlockerClaims) && admittedBlockerClaims.length > 0 ? { admittedBlockerClaims } : {}),
      ...(Number.isSafeInteger(admittedBlockerCount) && admittedBlockerCount > 0 ? { admittedBlockerCount } : {}),
      ...(isReviewBlockerClaim(gateBlockerClaim) ? { blockerClaim: gateBlockerClaim } : {}),
      ...(Array.isArray(gateBlockerClaims) && gateBlockerClaims.length > 0 ? { blockerClaims: gateBlockerClaims } : {}),
    };
    return {
      loop: declaration,
      ...(grade == null ? {} : { grade: writtenGrade(grade) }),
      ...(gradeBaseline == null ? {} : {
        gradeBaseline: {
          measuredAt: gradeBaseline.measuredAt,
          priorDrives: gradeBaseline.priorDrives,
          failures: [...gradeBaseline.failures],
          ...(typeof gradeBaseline.baseCommit === "string" && gradeBaseline.baseCommit.length > 0 ? { baseCommit: gradeBaseline.baseCommit } : {}),
        },
      }),
      ...(Object.keys(review).length === 0 ? {} : { review }),
      // 222/02 (ADR-003) — on a build, the change baseline its review is judged from; on a review run,
      // the pass identity (`buildRunId`, `pass`). Written only when code review is on.
      ...(codeReview == null ? {} : { codeReview }),
      ...(progress == null ? {} : {
        progress: {
          resets: progress.resets,
          attemptRunId: progress.attemptRun?.runId ?? null,
          summary: progress.summary ?? null,
          continuation: progressContinuation,
        },
      }),
      ...(lane == null ? {} : { lane: { worktree: lane.worktree, branch: lane.branch, baseCommit: lane.baseCommit } }),
      ...(wave == null ? {} : { wave: { members: [...wave.members], baseCommit: wave.baseCommit, bound: wave.bound } }),
    };
  }

  // ===================== THE GRADE BASELINE — a story is graded on what it changed =====================
  //
  // MEASURED 2026-09-12 on milestone 127's first story, driven on a SHARED checkout: the rubric
  // was red on seven cases and not one was in the story's write set. The shell read every one as
  // the story's — a deadlock the shell built for itself.
  //
  // THE RULE. A story is graded on the DELTA from a baseline: the rubric's failing-case set,
  // measured ONCE through the same `work:grade` the grade itself uses (no run claimed). Every
  // grade after it is reduced to the cases the baseline did not carry; the rest are INHERITED —
  // named in the narration, carried in the count, and excluded from the verdict, the progress
  // sampler and the fix payload.
  //
  // PERSISTED ON THE DRIVE'S BRIEF (`brief.gradeBaseline`) so a `--resume` reads it back rather
  // than paying for it again. 129/04 (ADR-003 §1): under `refine_first` the baseline is a property
  // of the BASE COMMIT, measured once per wave in a lane and persisted on every lane run of that
  // wave with the additive `baseCommit`; the selector below reads it back BY SHA across stories.
  //
  // `readGradeBaseline(runs, ref)` — by ref, as today: the latest run of that item carrying a
  // baseline, `baseCommit` carried through (null when the record has none).
  // `readGradeBaseline(runs, { baseCommit })` — by sha: the latest run of ANY item whose baseline
  // names that base. A baseline with no `baseCommit` never answers a sha selector, and a sha never
  // answers a ref: the two selectors never cross.
  function readGradeBaseline(runs, selector) {
    const byBase = selector !== null && typeof selector === "object";
    const baseCommit = byBase && typeof selector.baseCommit === "string" && selector.baseCommit.length > 0 ? selector.baseCommit : null;
    if (byBase && baseCommit == null) return null;
    let latest = null;
    for (const record of Array.isArray(runs) ? runs : []) {
      const baseline = record?.brief?.gradeBaseline;
      if (baseline == null || typeof baseline !== "object" || !Array.isArray(baseline.failures)) continue;
      if (byBase ? baseline.baseCommit !== baseCommit : record?.itemRef !== selector) continue;
      if (latest == null || String(record.createdAt ?? "") > String(latest.createdAt ?? "")) latest = record;
    }
    if (latest == null) return null;
    const baseline = latest.brief.gradeBaseline;
    return {
      measuredAt: typeof baseline.measuredAt === "string" ? baseline.measuredAt : null,
      priorDrives: Number.isSafeInteger(baseline.priorDrives) ? baseline.priorDrives : null,
      failures: baseline.failures.filter((name) => typeof name === "string"),
      runId: latest.runId,
      baseCommit: typeof baseline.baseCommit === "string" && baseline.baseCommit.length > 0 ? baseline.baseCommit : null,
    };
  }

  function applyGradeBaseline(answer, baseline) {
    if (baseline == null || !Array.isArray(baseline.failures) || baseline.failures.length === 0) return answer;
    const summary = gradeSummary(answer);
    if (summary == null || summary.verdict !== "fail") return answer;
    const grade = answer.grade;
    const failures = Array.isArray(grade.failures) ? grade.failures : [];
    const inherited = new Set(baseline.failures);
    const own = failures.filter((failure) => !(typeof failure?.case === "string" && inherited.has(failure.case)));
    const inheritedCount = failures.length - own.length;
    if (inheritedCount === 0) return answer;
    const cases = { ...(grade.cases ?? {}), failed: own.length };
    // No own failure left: the verdict is a pass on the delta. `case-failed` is the one code the
    // delta retires; the advisory codes describe the join and stand. No tenth code is invented —
    // the inherited count rides beside the answer, never inside `GradeRecord`.
    const verdict = own.length > 0 ? "fail" : "pass";
    const codes = (Array.isArray(grade.codes) ? grade.codes : []).filter((code) => own.length > 0 || code !== "case-failed");
    return { ...answer, grade: { ...grade, verdict, codes, cases, failures: own }, inherited: inheritedCount };
  }

  function failingCountFromGrade(answer) {
    const grade = answer?.grade;
    if (grade?.verdict !== "pass" && grade?.verdict !== "fail") return null;
    const failed = grade?.cases?.failed;
    return Number.isSafeInteger(failed) && failed >= 0 ? failed : null;
  }

  // MEASURE A BASELINE through `work:grade --run` with no run claimed — a baseline is a
  // measurement of the tree, not a verdict on a drive. Answers the baseline record, or null
  // when the rubric measured nothing (unconfigured, indeterminate) or threw — the fault is
  // reported through the one degrade sink and the story grades raw, exactly as before.
  // The caller supplies `priorDrives` (sequential: the story's earlier continue drives; a lane
  // on a clean base: 0) and the additive `baseCommit` (a lane's base; absent for sequential).
  async function measureGradeBaseline(ref, ctx, { now, priorDrives = 0, baseCommit = null } = {}) {
    try {
      const measured = await invokeRegistered("work:grade", { ref, run: true }, ctx);
      const measuredSummary = gradeSummary(measured);
      if (measuredSummary == null || (measuredSummary.verdict !== "pass" && measuredSummary.verdict !== "fail")) return null;
      const failures = (Array.isArray(measured.grade?.failures) ? measured.grade.failures : [])
        .map((failure) => failure?.case)
        .filter((name) => typeof name === "string" && name.length > 0);
      return {
        baseline: {
          measuredAt: now ?? new Date().toISOString(),
          priorDrives,
          failures,
          ...(baseCommit == null ? {} : { baseCommit }),
        },
        measured: measuredSummary,
      };
    } catch (error) {
      reportDegrade("loop-grade-baseline", error);
      return null;
    }
  }

  // ===================== 54/03 — THE GRADE'S OWN HALF OF THE GATE =====================
  //
  // Rung 3 of the cost ladder reads an answer the loop has ALREADY taken for the continue it is
  // gating — one `work:grade --run`, one bounded child process, per completed build. Nothing
  // below invokes the grade a second time.

  // The grade's SUMMARY, or null when this repository graded nothing.
  //
  // `configured !== true` IS THE HONEST-NO-OP GUARD (ADR-002 §3): a repository declaring no
  // `work.rubric` gets `indeterminate` / `rubric-unconfigured` — never a `pass` — and the loop
  // must then behave BYTE-FOR-BYTE as it does today.
  function gradeSummary(answer) {
    if (answer?.configured !== true) return null;
    const grade = answer?.grade;
    if (grade == null || typeof grade !== "object" || !GRADE_VERDICTS.includes(grade.verdict)) return null;
    const cases = grade.cases ?? {};
    return {
      verdict: grade.verdict,
      // REPORTED IN `GRADE_CODES`' OWN FROZEN ORDER, ordered here rather than trusted.
      codes: (Array.isArray(grade.codes) ? [...grade.codes] : [])
        .filter((code) => GRADE_CODES.includes(code))
        .sort((left, right) => GRADE_CODES.indexOf(left) - GRADE_CODES.indexOf(right)),
      cases: {
        total: Number.isSafeInteger(cases.total) ? cases.total : 0,
        failed: Number.isSafeInteger(cases.failed) ? cases.failed : 0,
        skipped: Number.isSafeInteger(cases.skipped) ? cases.skipped : 0,
      },
    };
  }

  // The grade's failing cases, as entries for the payload 70/04 already carries. Only a `fail`
  // contributes. 81/01 — measured the way it is written (`composeFixInput` renders each entry
  // with `JSON.stringify(finding, null, 2)` joined by a blank line), and bounded where written.
  const measureRenderedFinding = (entry) => JSON.stringify({ gate: "work:grade", ...entry }, null, 2).length + 2;

  function gradeFindings(answer) {
    const summary = gradeSummary(answer);
    if (summary == null || summary.verdict !== "fail") return [];
    const code = summary.codes.find((entry) => !ADVISORY_CODES.includes(entry)) ?? null;
    const failures = Array.isArray(answer?.grade?.failures) ? answer.grade.failures : [];
    const entries = failures.map((failure) => ({
      gate: "work:grade",
      code,
      // EMITTED VERBATIM (ADR-006 §1). The case identity and the message are the runner's own words.
      case: failure?.case ?? null,
      message: failure?.message ?? null,
      scenario: failure?.scenario ?? null,
    }));
    const bounded = boundGradeFailures(entries, { maxChars: PHASE_BRIEF_MAX_CHARS, measure: measureRenderedFinding });
    return bounded.failures.map((entry) => (entry.truncation == null ? entry : { gate: "work:grade", ...entry }));
  }

  // The stop CODE an `indeterminate` grade halts on, or null when it does not halt.
  // `rubric-unconfigured` is the ONE `indeterminate` that PROCEEDS EXACTLY AS TODAY. THE CODE IS
  // THE PRODUCER'S SOURCE, VALIDATED AGAINST THE FROZEN VOCABULARY (FF-5409); nothing here reads
  // the grade's `message`.
  function gradeStopCode(answer) {
    const summary = gradeSummary(answer);
    if (summary == null || summary.verdict !== "indeterminate") return null;
    return summary.codes.find((code) => code !== "rubric-unconfigured" && !ADVISORY_CODES.includes(code)) ?? null;
  }

  // The runner's exit, and its own words, when they explain an `indeterminate` the counts cannot:
  // a non-zero exit beside a report with no failing case reads "0 of N failing — indeterminate"
  // otherwise. Empty on a clean exit, so the common halt's Details are unchanged. `answer` is a
  // `work:grade --run` answer or `{ grade }` alone (a recorded grade carries no `detail`).
  function gradeExitFacts(answer) {
    const exit = answer?.grade?.runner?.exit;
    if (!Number.isInteger(exit) || exit === 0) return {};
    return typeof answer?.detail === "string" && answer.detail.length > 0 ? { exit, runner: answer.detail } : { exit };
  }

  // The `grade-indeterminate` stop's producer — the grade command, and the code it returned. A
  // record whose verdict is `indeterminate` but whose codes name NO admissible stop is MALFORMED
  // and still halts; its producer names the command alone.
  function gradeStopProducer(code) {
    return code == null ? "work:grade" : `work:grade:${code}`;
  }

  // ===================== THE VERDICT DECIDES THE ACT (ADR-007 §3) =====================
  //
  //   pass          -> "proceed"  (cross to verify)
  //   fail          -> "redrive"  (re-drive the build, however many entries it contributed)
  //   indeterminate -> "halt"     (grade-indeterminate), EXCEPT `rubric-unconfigured` → "proceed"
  //   (unconfigured)-> null       (behave byte-for-byte as today)
  function gradeRoute(answer) {
    const summary = gradeSummary(answer);
    if (summary == null) return null;
    if (summary.verdict === "pass") return "proceed";
    if (summary.verdict === "fail") return "redrive";
    if (summary.verdict !== "indeterminate") return null;
    const proceedsAsToday = gradeStopCode(answer) == null && summary.codes.includes("rubric-unconfigured");
    return proceedsAsToday ? "proceed" : "halt";
  }

  // THE PAYLOAD IS THE ONE THE SHELL ALREADY BUILDS, NOT A SECOND ONE (ADR-008 §5). When the grade
  // contributes nothing the ladder's findings pass through VERBATIM; when it does, the payload
  // becomes a UNION and every entry names the rung that produced it.
  function mergeGateFindings(gate, contributed) {
    const findings = Array.isArray(gate?.findings) ? gate.findings : [];
    if (!Array.isArray(contributed) || contributed.length === 0) return findings;
    const produced = typeof gate?.gate === "string" && gate.gate.length > 0 ? gate.gate : null;
    const tagged = produced == null
      ? findings
      : findings.map((finding) => (
        finding != null && typeof finding === "object" && !Array.isArray(finding)
          ? { gate: produced, ...finding }
          : finding
      ));
    return [...tagged, ...contributed];
  }

  // ===================== 81/03 — THE FIX TRANSPORT IS 70's, AND ONLY 70's =====================
  //
  // THE SHAPE IS DECLARED, AND EVERY SITE PREPARES IT THROUGH ONE CONSTRUCTOR: the gate re-drive,
  // the progress `reset`, the progress `continue`, and the resume path's reconstruction.
  const LOOP_FIX_TRANSPORT_KEYS = Object.freeze([
    "buildRun",
    "resumeBuildRun",
    "findings",
    "changeUnderReview",
    "changeBaseline",
    "blocker",
    "blockers",
    "blockerCount",
    "progressContinuation",
  ]);

  function fixTransport({
    buildRun = null,
    resumeBuildRun = null,
    findings = [],
    changeUnderReview = "",
    changeBaseline = null,
    blocker = null,
    blockers = [],
    blockerCount = 0,
    progressContinuation = false,
  } = {}) {
    return {
      buildRun,
      resumeBuildRun,
      findings: Array.isArray(findings) ? findings : [],
      changeUnderReview,
      changeBaseline,
      blocker,
      blockers: Array.isArray(blockers) ? blockers : [],
      blockerCount: Number.isSafeInteger(blockerCount) ? blockerCount : 0,
      progressContinuation,
    };
  }

  // One accumulated-record entry for one grade: the record minus the two keys that describe the
  // RUN rather than the result. `runId` names the run whose brief this grade was read off, and is
  // null for the one grade no run carries — the exhausting cycle's own.
  function gradeRecordEntry(grade, runId) {
    return {
      gate: "work:grade",
      verdict: grade?.verdict ?? null,
      codes: Array.isArray(grade?.codes) ? [...grade.codes] : [],
      cases: grade?.cases ?? null,
      failures: writtenGrade(grade)?.failures ?? [],
      gradedAt: grade?.gradedAt ?? null,
      provenance: grade?.provenance ?? null,
      runId,
    };
  }

  // Does this run's RETRY LINEAGE already carry the same grade? The ONE `retryOf` walk is the
  // engine's (`retryLineage`, 126/00); this module keeps no traversal of its own.
  function retryOfContributor(run, candidates) {
    const gradedAt = run?.brief?.grade?.gradedAt ?? null;
    const lineage = retryLineage({ runs: candidates, record: run });
    return lineage
      .slice(0, -1)
      .some((prior) => (prior.brief?.grade?.gradedAt ?? null) === gradedAt);
  }

  // THE ACCUMULATED RECORD (ADR-008 §4): THE UNION OVER THIS LOOP'S OWN RUNS, KEYED BY
  // `loopRunId` — nothing more. The union is over GRADES, not over run records (a retried
  // attempt carries the same brief). An item never graded contributes NOTHING.
  async function accumulatedRecord(ctx, ref, loopRunId, { gate = null, trailing = null } = {}) {
    const grades = [];
    try {
      const item = ref == null ? null : await resolveItemExact(ctx, ref);
      const mine = [];
      for (const run of item?.dir == null ? [] : await readRuns(item)) {
        if (run?.brief?.loop?.loopRunId !== loopRunId) continue;
        const grade = run?.brief?.grade;
        if (grade == null || typeof grade !== "object") continue;
        mine.push(run);
      }
      for (const run of mine) {
        if (retryOfContributor(run, mine)) continue;
        grades.push(gradeRecordEntry(run.brief.grade, run.runId ?? null));
      }
    } catch (error) {
      reportDegrade("loop-grade-record-unavailable", error);
    }
    if (trailing != null) grades.push(gradeRecordEntry(trailing, null));
    return mergeGateFindings(gate, grades);
  }

  async function recordBuildProgress(input, options = {}) {
    if (!Number.isSafeInteger(input?.failingScenarios) || input.failingScenarios < 0) return null;
    const sample = options.sampleWorktreeProgress ?? sampleWorktreeProgress;
    const append = options.appendProgressSample ?? appendProgressSample;
    try {
      const measured = await sample({
        at: input.at,
        runId: input.run.runId,
        worktreePath: input.worktreePath,
        baseCommit: input.baseCommit,
        failingScenarios: input.failingScenarios,
      });
      return await append(input.item, input.run, measured);
    } catch (error) {
      if (typeof options.onFault === "function") {
        try {
          options.onFault(error);
        } catch (reportError) {
          reportDegrade("loop-progress", reportError);
        }
      } else {
        reportDegrade("loop-progress", error);
      }
      return null;
    }
  }

  // THE BUDGET'S ELAPSED, at both deadline sites and nowhere else (126/00 ADR-001, AMENDED). The
  // staleness threshold is HANDED IN from the one bound home beside the store's own `isStale`.
  function budgetElapsedMs({ runs, record, stalenessMs, now }) {
    return lineageElapsedMs({
      runs: retryLineage({ runs, record }),
      now,
      stalenessMs,
      isStale,
    });
  }

  // The transition options for a run written under `workspace` and locked under `lockWorkspace`
  // (129/04 ruling: `transitionOptions` splits into the lane workspace + the primary's lock). The
  // sequential shell passes one workspace for both.
  function transitionOptionsFor(ctx, { workspace = ctx.workspace, lockWorkspace = ctx.workspace } = {}) {
    return {
      workspace,
      lock: lockContextFor(lockWorkspace, ctx),
      publisherOptions: ctx.publisherOptions ?? null,
      journalOptions: ctx.effectsJournalOptions ?? {},
    };
  }

  // drivePhase — mint (or take the minted retry record) and drive one phase. The sequential
  // shell's one drive; the wave never calls it (a lane's drive is a child process, ADR-005 §1).
  //
  // 2026-09-24 — WHEN `ctx.spawnPhaseDrive` IS HANDED IN, THE DRIVE IS A CHILD PROCESS in the
  // primary, through the same seam and the same outcome mapping as a lane's (`child-drive.mjs`).
  // The foreground launch hands it in; `runLoopBody` without it keeps the in-process drive the
  // sequential suites fake through the registry. A child death is then this run's
  // `runtime_offline`, retried on its lineage, never the loop's own silent death.
  //
  // 131/03 (ADR-001 §1(b)) — `answer` RE-DRIVES A RUN THAT WAITED ON A HUMAN: the waiting record is
  // the `retryRecord`, so nothing is minted and the same run is driven at the same attempt with the
  // answer typed into its own session. An answer never rides a new run.
  //
  // 147/00 — `halt` is a REPAIR drive's hand-over: written under the aof home keyed by the run
  // (`loop-repairs/<runId>.json`) before either drive path, and named to the session as `--halt`.
  async function drivePhase({ ref, phase, cycle, declaration, brief = runBrief(declaration), retryRecord = null, fix = null, answer = null, gradeAbsent = null, changeBaseline = null, progressBaseCommit = null, all = false, autonomous = false, halt = null, review = null, transitionOptions = null, now }, ctx) {
    if (answer != null && retryRecord == null) throw new TypeError("drivePhase: an answer re-drives the run that waited for it, so it needs that run as retryRecord");
    const item = requireLocalCheckout(await resolveItemExact(ctx, ref), ref);
    const opts = transitionOptions ?? transitionOptionsFor(ctx);
    if (declaration.execution != null) brief = { ...brief, nativeAskContext: ctx.nativeAskContext ?? askContext({ ctx, scope: declaration.scope, loopRunId: declaration.loopRunId }).site };
    const { record } = retryRecord == null
      ? await transitionRunStart(
        item,
        {
          brief,
          ...(declaration.execution == null ? {} : { execution: executionForPhase(declaration.execution, declaration.phase) }),
          node: meshNodeIdOf(ctx.workspace.config),
          now,
        },
        opts,
      )
      : { record: retryRecord };

    // 141, 143/03 (ADR-004 §4) — the drive is lent the FLAG parts of its own phase's recorded choice,
    // read off the declaration; a part from config or the default is not lent, so the drive resolves it
    // from the same config. A declaration with no `sessions` lends 141's `thinking`.
    const autonomousPhase = autonomous === true && phase !== "review";
    const lend = sessionLendFor(declaration, phase);
    const thinking = lend.thinking ?? null;
    const model = lend.model ?? null;
    // A parked repair resumes in another invocation. Its original hand-over
    // includes the lane and diagnostics which the compact run brief omits.
    const haltFile = halt != null ? await writeHandOver(record.runId, halt, ctx)
      : phase === "repair" ? loopRepairFilePath(record.runId, { env: ctx.globalWorkStoreOptions?.env }) : null;
    if (typeof ctx.spawnPhaseDrive === "function") {
      const { outcome, settlementContext } = await drivePhaseInChild(ctx, {
        ref,
        phase,
        runId: record.runId,
        bounds: runDeadlinePolicy(loopBoundsFromConfig(ctx.workspace), record,
          retryRecord == null ? [] : await readRuns(item)),
        thinking,
        model,
        ...(lend.runtime == null ? {} : { runtime: lend.runtime }),
        // 143/01 (ADR-002 §5) — the whole-item cascade crosses the process boundary on the argv.
        all: all === true,
        autonomous: autonomousPhase,
        fix: answer == null ? fix : null,
        answerFile: answer == null ? null : askFileFor(record.runId, askEnvFor(ctx)),
        haltFile,
        review,
      });
      return { item, record, outcome, cycle, phase, changeBaseline, progressBaseCommit, settlementContext, gradeAbsent };
    }

    let settlementContext = null;
    const outcome = await invokeRegistered(
      `work:drive-${phase}`,
      { ref, ...(haltFile == null ? {} : { halt: haltFile }) },
      {
        ...ctx,
        loopDrive: {
          runId: record.runId,
          ...(record.execution == null ? {} : { execution: record.execution }),
          ...(thinking == null ? {} : { thinking }),
          ...(model == null ? {} : { model }),
          // 143/01 (ADR-002 §5) — and in-process, on the lend.
          ...(all === true ? { all: true } : {}),
          ...(autonomousPhase ? { autonomous: true } : {}),
          ...(answer != null ? { answer } : fix == null ? {} : { fix }),
          // 222/02 — a code review's pass transport, in-process on the lend as across the argv.
          ...(review == null ? {} : { review }),
          recordSettlementContext(value) {
            settlementContext = value;
          },
        },
      },
    );
    return { item, record, outcome, cycle, phase, changeBaseline, progressBaseCommit, settlementContext, gradeAbsent };
  }

  // The child drive in the PRIMARY: the fix rides a file under the aof home for this one spawn,
  // the stop source's signal (composed onto `agentSessionDriverOptions` by the body) ends the
  // child's stdin, and the parent's deadline is the lane's (`driveDeadlineMs(bounds)`).
  // The child runs where it is handed; the sequential default is the primary, as the ladder's is.
  async function drivePhaseInChild(ctx, {
    bounds,
    ref,
    phase,
    runId,
    fix,
    thinking = null,
    model = null,
    runtime = null,
    all = false,
    autonomous = false,
    answerFile = null,
    haltFile = null,
    review = null,
    worktreePath = ctx.workspace.projectRoot,
  }) {
    const env = ctx.globalWorkStoreOptions?.env;
    const fixFile = fix == null ? null : loopFixFilePath(runId, { env });
    const reviewFile = review == null ? null : loopReviewFilePath(runId, { env });
    const signal = ctx.agentSessionDriverOptions?.signal;
    try {
      for (const [file, value] of [[fixFile, fix], [reviewFile, review]]) {
        if (file == null) continue;
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
      }
      const answer = await ctx.spawnPhaseDrive({
        ref,
        phase,
        runId,
        lane: worktreePath,
        ...(fixFile == null ? {} : { fixFile }),
        ...(answerFile == null ? {} : { answerFile }),
        ...(haltFile == null ? {} : { haltFile }),
        ...(reviewFile == null ? {} : { reviewFile }),
        ...(thinking == null ? {} : { thinking }),
        ...(model == null ? {} : { model }),
        ...(runtime == null ? {} : { runtime }),
        ...(all === true ? { all: true } : {}),
        ...(autonomous ? { autonomous: true } : {}),
        env: {
          ...(typeof process.env.AOF_GLOBAL_HOME === "string" ? { AOF_GLOBAL_HOME: process.env.AOF_GLOBAL_HOME } : {}),
          ...(env ?? {}),
        },
        deadlineMs: driveDeadlineMs(bounds),
        ...(signal == null ? {} : { signal }),
        graceMs: LANE_CANCEL_GRACE_MS,
      });
      return { outcome: childDriveOutcome(answer), settlementContext: answer?.document?.settlementContext ?? null };
    } finally {
      if (fixFile != null) await rm(fixFile, { force: true }).catch((error) => reportDegrade("loop-fix-file", error));
      if (reviewFile != null) await rm(reviewFile, { force: true }).catch((error) => reportDegrade("loop-review-file", error));
    }
  }

  // writeHandOver(runId, halt, ctx) — the repair session's hand-over, under the aof home and never in
  // a checkout (129/ADR-005 §3: a lane's or the primary's `git add -A` would commit it). Kept after
  // the drive, as the record of what the session was handed; its path is answered.
  async function writeHandOver(runId, halt, ctx) {
    const file = loopRepairFilePath(runId, { env: ctx.globalWorkStoreOptions?.env });
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, `${JSON.stringify(halt, null, 2)}\n`, "utf8");
    return file;
  }

  // repairLaneHalt({ act, halt, loopRunId, declare, repairOn, diagLog, scope, now, narrate, worktreePath }, ctx)
  //   → { decision: "resume", runId } | { decision: "stop", facts }   (147/00, 147/01)
  //
  // ONE REPAIR PER HALT. The engine's pure `decideHaltRepair` is asked twice, cheap facts first: the
  // stop and the switch decide most halts without opening the store; only a repairable halt pays for
  // the run read that answers `priorRepair` — a `repair` run under this loopRunId, on this ref, for
  // this stop — which is what makes the bound hold across an operator's `--resume` (it keeps the id).
  //
  // On `repair`: mint a run on the halted ref (this loop's declaration at phase `repair`, and
  // `brief.halt`); a refused mint (`duplicate-run` …) is a stop naming the code. Then drive it through
  // `drivePhase` on that record — the child seam from the PRIMARY (Q5: merge-home and the reopen act
  // from there, and the lane may not exist), continue's flag lend, the hand-over written by the run —
  // and settle it with the child's outcome; a session that asked a question waits for its answer in
  // place (2026-11-14, below). `facts` are what the shell appends to the halt line's Details.
  //
  // The repair is driven where `ctx` names (the primary, from the shell), and a question it asks is read
  // from that same tree: `worktreePath` is handed like the ladder's, its sequential default the ctx's.
  async function repairLaneHalt(options, ctx) {
    const {
      act,
      halt = {},
      loopRunId,
      declare,
      repairOn,
      diagLog = null,
      scope,
      now,
      narrate = NO_PRINT,
      worktreePath = ctx.workspace.projectRoot,
    } = options;
    if (decideHaltRepair({ stop: act.stop, repairOn }) !== "repair") return { decision: "stop", facts: null };
    const ref = act.ref ?? scope;
    const item = await resolveItemExact(ctx, ref);
    if (item == null) return { decision: "stop", facts: { repair: "refused:ref-not-found" } };
    const priorRepair = (await readRuns(item)).find((run) => run?.brief?.loop?.phase === "repair"
      && run.brief.loop.loopRunId === loopRunId && run.brief?.halt?.stop === act.stop) ?? null;
    if (decideHaltRepair({ stop: act.stop, repairOn, priorRepair }) !== "repair") return { decision: "stop", facts: { repaired: priorRepair.runId } };

    const declaration = declare();
    let record;
    try {
      // THE RUNNER'S OWN WORDS RIDE THE RECORD. A grade halt whose runner exited non-zero carries the
      // tail of its output (`gradeExitFacts`, bounded where `work:grade` builds it). The halt line and
      // the hand-over file hold it too, but neither is the run store: kept on `brief.halt`, the halt is
      // still diagnosable from the run record alone, with no second run of the rubric. No other halt
      // carries `runner`, so every other repair's `brief.halt` is the two keys it was.
      const runnerWords = typeof halt.details?.runner === "string" && halt.details.runner.length > 0 ? halt.details.runner : null;
      const brief = { ...runBrief(declaration), halt: { stop: act.stop, producer: act.producer ?? null, ...(runnerWords == null ? {} : { runner: runnerWords }) }, ...(declaration.execution == null ? {} : { nativeAskContext: askContext({ ctx, scope, loopRunId }).site }) };
      ({ record } = await transitionRunStart(item, { brief, node: meshNodeIdOf(ctx.workspace.config), now, ...(declaration.execution == null ? {} : { execution: executionForPhase(declaration.execution, declaration.phase) }) }, transitionOptionsFor(ctx)));
    } catch (error) {
      return { decision: "stop", facts: { repair: `refused:${error?.code ?? "run-start-error"}` } };
    }
    // The hand-over: the halt's code, producer and ref, the Details text exactly as the account
    // printed it, this invocation's loop-diag log, the lane facts the halt carried (null where none).
    const line = typeof halt.line === "string" ? halt.line : "";
    const at = line.indexOf(" Details: ");
    const details = halt.details ?? {};
    const handOver = {
      stop: act.stop,
      producer: act.producer ?? null,
      ref,
      details: at < 0 ? null : line.slice(at + " Details: ".length),
      diagLog,
      lane: details.lane ?? null,
      branch: details.branch ?? null,
      base: details.base ?? null,
      tip: details.tip ?? null,
      scope,
    };
    await narrate(`Driving ${ref} — repair of ${act.stop}, run ${record.runId}.`);
    let driven = await drivePhase({ ref, phase: "repair", cycle: 1, declaration, autonomous: declaration.autonomous, retryRecord: record, halt: handOver, now }, ctx);
    // SETTLED BEFORE ANY RETURN (130/ADR-003 §3, FF-13002), the cross to verify's shape: a session that
    // asked settles to itself (`settleDriven` passes `needs-input` through untouched), so the wait below
    // starts from a settled binding and a parked question can return without leaving a drive unsettled.
    driven = await settleDriven(driven, ctx, { now, narrate });
    // A REPAIR MAY ASK (2026-11-14). A decision or a permission only the operator can give — "may I
    // change the rubric?", "this dirty file is yours: commit it or leave it?" — is asked like any
    // driven session's question: the loop WAITS for the answer in this process (notified, answered
    // with `aof work answer <ref> "…"`) and types it into the same repair session. Only a question
    // that goes unanswered past the loop's bound, or a stop, parks it in interactive mode.
    // Autonomous repairs park immediately, as the main walk does.
    if (driven.outcome.outcome === "needs-input") {
      const bounds = loopBoundsFromConfig(ctx.workspace);
      const ask = askContext({ ctx, narrate, parkImmediately: declaration.autonomous === true, bounds: { scheduleToCloseMs: bounds.scheduleToCloseMs, heartbeatMs: bounds.heartbeatMs }, invokedAt: now, scope, loopRunId });
      const waited = await awaitAnswer(driven, {
        ...ask.site,
        drive: (answer) => drivePhase({ ref, phase: "repair", cycle: 1, declaration, autonomous: declaration.autonomous, retryRecord: driven.record, halt: handOver, answer, now }, ctx),
        ref,
        phase: "repair",
        item: driven.item,
        cwd: worktreePath,
      }, ask.deps);
      if (waited.parked != null) {
        if (declaration.autonomous === true) return { decision: "park", runId: record.runId };
        return { decision: "stop", facts: { repair: record.runId, repairOutcome: "needs-input" } };
      }
      driven = await settleDriven(waited.phaseRun, ctx, { now, narrate });
    }
    const terminal = driven.record?.state ?? driven.outcome.outcome;
    return terminal === "done"
      ? { decision: "resume", runId: record.runId }
      : { decision: "stop", facts: { repair: record.runId, repairOutcome: terminal } };
  }

  function progressReportFacts(act) {
    if (act?.stop === "progress-exhausted") {
      return {
        resets: act.resets,
        resetBound: act.resetBound,
        summary: act.summary,
      };
    }
    if (act?.stop === "no-progress") {
      return {
        failingCount: act.failingCount,
        progressBound: act.progressBound,
      };
    }
    return {};
  }

  // settleDriven — the run's terminal write. `options.transitionOptions` names the workspace the
  // record is written under (a lane's, for a lane run); the default is the ctx's own.
  // 129/04 (ADR-004 §4): `outcome.outcome === "cancelled"` settles `cancelled` with no reason —
  // the operator's second signal on a lane child. 130/02 (130/ADR-003 §4): the in-process driver
  // answers a caller's abort as `{ outcome: "failed", failureReason: "cancelled" }` through its
  // own stop bracket, and that settles `cancelled` too — `running>cancelled` is the edge, a clean
  // cancel records `failureReason: null` and reads `not-retryable`, and the store is untouched.
  // DEFAULT DECISION: the spend settle's `exitReason` for a cancel stays `"error"` (the existing
  // non-done word; the transcript is partial).
  async function settleDriven(driven, ctx, { now, narrate = NO_PRINT, transitionOptions = transitionOptionsFor(ctx) } = {}) {
    const { item, record, outcome } = driven;
    if (outcome.outcome === "needs-input") return driven;
    const terminal = outcome.outcome === "done"
      ? "done"
      : outcome.outcome === "cancelled" || outcome.failureReason === "cancelled" ? "cancelled" : "failed";
    const resumeAfter = terminal === "failed" && outcome.failureReason === "session_limit"
      ? parseResumeAfter(null, { now }).resumeAfter
      : null;
    if (driven.settlementContext?.projectsDir && driven.settlementContext.spendBaselineAvailable !== false) {
      try {
        const spend = await settleSpendFromTranscript(item, {
          runId: record.runId,
          projectsDir: driven.settlementContext.projectsDir,
          baseline: driven.settlementContext.transcriptBaseline,
          exitReason: terminal === "done" ? "final_output" : "error",
          now,
        });
        if (!spend.stamped && spend.reason !== "already-settled") {
          reportDegrade("loop-spend-unavailable", new Error(spend.reason ?? "unknown"));
        }
      } catch (error) {
        reportDegrade("loop-spend-unavailable", error);
      }
    }
    try {
      // 134/03 (ADR-003 §4): the spend was settled (or withheld) above against the resume baseline,
      // so the seam must not settle it again over the whole transcript tree — `spendSettled: true`.
      // It still stamps the person's answers, from this drive's own transcript directory: `run-complete`
      // inside a driven session writes nothing, so this is where the loop's path stamps them.
      const completed = await transitionRunComplete(
        item,
        {
          runId: record.runId,
          outcome: terminal,
          failureReason: terminal === "failed" ? outcome.failureReason ?? "agent_error" : null,
          resumeAfter,
          now,
          suspended: awakeClock.suspendedSpans(Date.parse(record.createdAt), Date.parse(now ?? new Date().toISOString())),
        },
        { ...transitionOptions, projectsDir: driven.settlementContext?.projectsDir, spendSettled: true },
      );
      return { ...driven, record: completed.record };
    } catch (error) {
      // A SETTLE THAT LOSES A RACE IS A CONFLICT TO REPORT, NEVER A DEATH (2026-09-12). The store
      // stays strict; the loop reads what is on disk, says so, and carries on with the DRIVER'S
      // observation as the outcome that steers it.
      if (error?.code !== "illegal-transition") throw error;
      const current = (await readRuns(item)).find((run) => run.runId === record.runId) ?? record;
      reportDegrade("loop-settle-conflict", error);
      await narrate(
        `Settle conflict on ${item.ref} — run ${record.runId} was already ${current.state}${current.failureReason ? ` (${current.failureReason})` : ""} at ${current.updatedAt}; the driver observed ${terminal}. Record left as it stands.`,
      );
      return { ...driven, record: current, settleConflict: { recorded: current.state, observed: terminal } };
    }
  }

  // THE GRADE RIDES THE `driven` ROW (54/03, ADR-008 §1-2), and NOTHING ABOVE IT MOVES. The row
  // carries the grade's SUMMARY, never its failures; 81/02 — and the declared absence, on the
  // same row. 129/04 (ADR-004 §6) — a LANE row gains `lane`, `baseCommit` and `merge`, appended
  // last, and only on the lane path; a `sequential` row is byte-identical. 130/02 — a drive the
  // source cancelled reads `outcome: "cancelled"`, the row 129/04 task 06 defines for lanes,
  // produced here for the in-process drive too: the record's terminal word, never the driver's
  // `failed` wearing a reason.
  function drivenRow(entry) {
    const grade = entry.grade ?? null;
    return {
      ref: entry.item.ref,
      phase: entry.phase,
      runId: entry.record.runId,
      outcome: entry.record.state === "cancelled" ? "cancelled" : entry.outcome.outcome,
      attempt: entry.record.attempt,
      cycle: entry.cycle,
      ...(grade == null ? {} : { verdict: grade.verdict, codes: grade.codes, cases: grade.cases }),
      ...(entry.gradeAbsent == null ? {} : { graded: false, gradeAbsence: entry.gradeAbsent }),
      ...(entry.lane == null ? {} : { lane: { worktree: entry.lane.worktree, branch: entry.lane.branch } }),
      ...(entry.lane == null ? {} : { baseCommit: entry.lane.baseCommit ?? null }),
      ...(entry.merge == null ? {} : { merge: { outcome: entry.merge.outcome, commit: entry.merge.commit ?? null } }),
    };
  }

  // boardConflictHalt(ref, ctx) — 209/03 (ADR-003): the halt a phase for `ref` must stop on, or
  // null. The store answers the conflicts under `ref`'s top-level ref, which hold the workflow that
  // contains them; workflows under other refs carry on. A workspace that keeps its tracking in
  // files has no such operation, so it answers null without a board read.
  async function boardConflictHalt(ref, ctx) {
    const [conflict] = await ctx.workspace?.workItemStore?.boardConflicts?.({ within: ref }) ?? [];
    if (conflict == null) return null;
    return {
      act: { act: "halt", stop: "board-conflict", ref, producer: "work-store:work-board-conflict" },
      details: {
        conflict: conflict.ref,
        boardId: conflict.id,
        revision: conflict.revision,
        ...(conflict.deleted ? { deleted: true } : {}),
        resync: `aof work board resync ${conflict.ref}`,
      },
    };
  }

  function storeStop(error, haltDecision) {
    const mapped = mapStoreRefusal(error);
    return mapped == null ? null : haltDecision(mapped.stop, null, mapped.producer);
  }

  // THE RETRY LADDER — a `failed` drive is retried on its lineage up to the cap, each attempt
  // bounded by the compute budget (`decideScheduleToClose`, one of the two deadline sites).
  //
  //   phaseRun  — the settled drive to retry from
  //   drive(retryRecord) — performs the same phase on the admitted retry record and answers an
  //               UNSETTLED phase run; the shell's is `drivePhase`, the wave's is a child spawn
  //               in the SAME lane (ADR-004 §4)
  //
  // Answers `{ phaseRun }` at a terminal outcome, or `{ phaseRun, halt: { act, details } }` when
  // the budget, the store or a `needs-input` stopped it. Every retried attempt pushes its own row.
  //
  // 130/02 (130/ADR-003 §7) — THE ORDER HOLDS AT THIS SITE TOO: settle → interrupt → needs-input →
  // retry. A `cancelled` record is never retried (it is `not-retryable` in any case, and the halt
  // for it is the caller's), and when `options.stopSource` is handed in it is polled after every
  // attempt settles — a level read there returns `{ phaseRun }` to the caller, whose own read of
  // the source halts `operator-interrupt` naming that attempt's run rather than minting another.
  async function retryUntilTerminal(phaseRun, { drive, ref, phase, brief, item = phaseRun.item, transitionOptions }, bookkeeping, options) {
    const { narrate = NO_PRINT, cap, scheduleToCloseMs, stalenessMs, haltDecision, node, stopSource = null } = options;
    // The instant is a VALUE (the shell's injected `now`, or none) or a CLOCK the wave hands in so
    // each attempt of a lane is stamped at its own instant and the lineage budget sums real time.
    const clock = () => (typeof options.now === "function" ? options.now() : options.now);
    const stopped = async () => {
      if (stopSource == null) return false;
      await stopSource.poll();
      return stopSource.level() >= 1;
    };
    while (phaseRun.outcome.outcome === "failed" && phaseRun.record?.state !== "cancelled") {
      const now = clock();
      try {
        // The in-process site carries no instant forward: it sums the lineage over the item's
        // runs AS THEY STAND AT THIS MOMENT, which is what lets it charge the attempts this
        // invocation has already driven.
        const itemRuns = await readRuns(item);
        const head = itemRuns.find((run) => run.runId === phaseRun.record.runId) ?? phaseRun.record;
        const retryDeadline = decideScheduleToClose({
          elapsedMs: budgetElapsedMs({
            runs: itemRuns,
            record: head,
            stalenessMs,
            now: now ?? new Date().toISOString(),
          }),
          ceilingMs: scheduleToCloseMs,
        });
        if (retryDeadline.act === "halt") {
          const halt = { ...retryDeadline, ref };
          return { phaseRun, halt: { act: halt, details: { deadline: halt.deadline, ceilingMs: halt.ceilingMs, elapsedMs: halt.elapsedMs, disposition: halt.disposition } } };
        }
        const retried = await transitionRunStart(
          item,
          {
            mode: "retry",
            maxAttempts: cap,
            brief,
            node,
            now,
          },
          transitionOptions ?? transitionOptionsFor(options.ctx),
        );
        // A drive through THIS site is announced by `Retrying` rather than `Driving`, printed after
        // the mint is admitted, for the same reason `Resumed` is.
        await narrate(`Retrying ${ref} — ${phase}, attempt ${retried.record.attempt} of ${cap} (${phaseRun.record.failureReason}).`);
        let retryRun = await drive(retried.record);
        // Settled at ITS OWN instant, so the attempt's span (mint → settle) is what the lineage
        // budget charges — a fixed injected `now` still prices every attempt at 0, as the shell's
        // sequential suites rely on.
        retryRun = await settleDriven(retryRun, options.ctx, { now: clock(), narrate, ...(transitionOptions == null ? {} : { transitionOptions }) });
        bookkeeping.driven.push(drivenRow(retryRun));
        phaseRun = retryRun;
        if (await stopped()) return { phaseRun };
        if (retryRun.outcome.outcome === "needs-input") {
          // 131/03 (task 01, ruling 8) — A RETRIED ATTEMPT THAT ASKS WAITS IN ITS OWNER, and a park is
          // HANDED BACK rather than halted on: this ladder serves the shell and the wave, which give a
          // park different meanings. The answer re-drives the same attempt through `drive(record,
          // answer)`, and its run is settled here as any attempt's is.
          const waited = await awaitAnswer(retryRun, {
            ...options.ask?.site,
            drive: (answer) => drive(retryRun.record, answer),
            ref,
            phase,
            item,
            cwd: options.ctx?.workspace?.projectRoot,
          }, options.ask?.deps);
          if (waited.parked != null) return { phaseRun, parked: waited.parked };
          retryRun = await settleDriven(waited.phaseRun, options.ctx, { now: clock(), narrate, ...(transitionOptions == null ? {} : { transitionOptions }) });
          bookkeeping.driven.push(drivenRow(retryRun));
          phaseRun = retryRun;
          if (await stopped()) return { phaseRun };
        }
      } catch (error) {
        const stop = storeStop(error, haltDecision);
        if (stop != null) {
          stop.ref = ref;
          return {
            phaseRun,
            halt: {
              act: stop,
              details: {
                readyAt: error.readyAt,
                attempt: phaseRun.record.attempt,
                failureReason: phaseRun.record.failureReason,
                // 138/01 (ADR-003 §5) — the screen a blocked session was stopped on, as its id string,
                // so the halt line reads `screen=<id>`. Absent for every other failure.
                ...(phaseRun.outcome?.screen?.id != null ? { screen: phaseRun.outcome.screen.id } : {}),
              },
            },
          };
        }
        break;
      }
    }
    return { phaseRun };
  }

  // ===================== 222/02 — THE INDEPENDENT CODE REVIEW (ADR-002, ADR-003) =====================
  //
  // settleCodeReview({ item, ref }, bookkeeping, ctx, options) → { next: "verify" | "build" | "halt", halt? }
  //
  // Reached once the deterministic ladder is clean on a loop-built story and code review is on for the
  // run. What is owed is read off the run records first (`decideCodeReviewOwed`), so a fresh walk, a
  // lane and a resume take one path. An owed pass is driven in a fresh session (`review`, never resuming
  // the maker) with its identity on its brief; its validated verdict and the decision over it are
  // recorded on the review run before it settles, so a resume replays the decision instead of taking it
  // again. Then the decision is acted on: a clean pass (or one with only Important findings and Nits)
  // moves the story to in-review through the status verb, once; an admitted fix rides the pending-fix
  // map back to continue; a halt is returned with its counts. A review that leaves no complete verdict
  // is a failed attempt, under the existing retry ladder, and never promotes.
  //
  // 229/08 (ADR-003 §2) — `options.lens: "security"` runs the plan's security review through this same
  // lifecycle: its own passes (`lensRuns`), the security lens on the drive, the shared review rounds, and a
  // Blocker count compared with its own lens's last. `options.promote: false` leaves the move to in-review to
  // the lens that follows, so a story reaches review only once every lens it owes is clean.
  async function settleCodeReview({ item, ref = item.ref }, bookkeeping, laneOrPrimaryCtx, options = {}) {
    const { haltDecision, loopRunId, spawnReviewDrive = null, lens = CODE_LENS } = options;
    // A lane hands the spawn of its own review child (wave.mjs); the ladder's ctx is otherwise the one.
    const ctx = typeof spawnReviewDrive === "function" ? { ...laneOrPrimaryCtx, spawnPhaseDrive: spawnReviewDrive } : laneOrPrimaryCtx;
    const halt = (act, details = {}) => ({ next: "halt", halt: { act, details } });
    const owedNow = async () => decideCodeReviewOwed({ runs: lensRuns(await readRuns(item), lens), loopRunId });
    let owed = await owedNow();
    if (owed.act === "none") return { next: "verify" };
    if (owed.act === "running") {
      return halt(haltDecision("run-not-retryable", ref, "review:run-still-running"), { reviewRun: owed.reviewRun.runId });
    }
    if (owed.act === "review" || owed.act === "retry") {
      const reviewed = await driveCodeReview(owed, { item, ref }, bookkeeping, ctx, options);
      if (reviewed != null) return reviewed;
      owed = await owedNow();
    }
    return await actOnCodeReview(owed, { ref }, bookkeeping, ctx, options);
  }

  // settleReviews({ item, ref, lenses }, …) — every lens a built story owes, in order (`reviewLenses`): each
  // lens but the last leaves the move to in-review to the next, and the first that does not answer `verify`
  // is the answer. No lens owed answers `verify` with nothing driven.
  // An approval the plan stands before a review step (`approvals`, `planSteps`' list) is asked before that lens runs.
  async function settleReviews({ item, ref = item.ref, lenses, approvals = [], plan }, bookkeeping, ctx, options = {}) {
    for (const [index, lens] of lenses.entries()) {
      const step = lens === SECURITY_LENS ? PLAN_STEP_NAMES.securityReview : PLAN_STEP_NAMES.codeReview;
      for (const approval of approvals.filter((entry) => entry.before === step)) {
        const settled = await settleApproval(item, approval, ctx, options);
        if (settled != null) return { next: "halt", halt: settled.halt, ...(settled.parked == null ? {} : { parked: settled.parked }) };
      }
      await checkDirectPlan(ref, plan, invokeRegistered, ctx);
      const reviewed = await settleCodeReview({ item, ref }, bookkeeping, ctx, { ...options, lens, promote: item.type !== "milestone" && index === lenses.length - 1 });
      if (reviewed.next !== "verify") return reviewed;
    }
    return { next: "verify" };
  }

  // The verdict's decision, through the existing review-gate policy and its bounds. The rounds are the
  // story's, whichever lens admits a fix; the Blocker count is compared with the same lens's last.
  const blockerKey = (ref, lens) => (lens === SECURITY_LENS ? `${ref}\0${lens}` : ref);
  const codeReviewDecision = (result, ref, { reviewRounds, reviewBlockerCounts }, bounds = {}, lens = CODE_LENS) => decideCodeReviewVerdict({
    result,
    completedRounds: reviewRounds.get(ref) ?? 0,
    cap: bounds.reviewCap,
    hardCap: MAX_REVIEW_ROUNDS,
    previousBlockerCount: reviewBlockerCounts.get(blockerKey(ref, lens)),
  });
  const lensWords = (lens) => (lens === SECURITY_LENS ? "security review" : "code review");
  const capitalised = (words) => `${words[0].toUpperCase()}${words.slice(1)}`;

  // One review pass, driven to a terminal outcome. Answers null once a complete verdict (and its
  // decision) is on the record, or the halt that stopped it.
  async function driveCodeReview(owed, { item, ref }, bookkeeping, ctx, options) {
    const { narrate = NO_PRINT, now, resolved, loopRunId, startedAt, declarationFor, haltDecision, bounds, transitionOptions = null, lens = CODE_LENS } = options;
    const { cycles, driven } = bookkeeping;
    const lensed = lens === SECURITY_LENS ? { lens } : {};
    const key = `${ref}\0review${lens === SECURITY_LENS ? `\0${lens}` : ""}`;
    const cycle = (cycles.get(key) ?? 0) + 1;
    cycles.set(key, cycle);
    const declaration = declarationFor({ ...resolved, loopRunId, phase: "review", cycle, startedAt });
    const brief = runBrief(declaration, { codeReview: { buildRunId: owed.buildRun.runId, pass: owed.pass, ...lensed } });
    const review = { buildRun: { runId: owed.buildRun.runId, sessionId: owed.buildRun.sessionId ?? null, node: owed.buildRun.node ?? null }, changeBaseline: owed.baseline, priorBlockers: owed.priorBlockers, ...lensed };
    const settleOptions = { now, narrate, ...(transitionOptions == null ? {} : { transitionOptions }) };
    // The verdict is read, and the decision over it recorded on the review run, before the run settles.
    const judge = async (phaseRun) => {
      if (phaseRun.outcome.outcome !== "done") return phaseRun;
      const result = (await readRuns(phaseRun.item)).find((run) => run.runId === phaseRun.record.runId)?.brief?.reviewResult ?? null;
      if (result?.status !== "complete") {
        return { ...phaseRun, outcome: { ...phaseRun.outcome, outcome: "failed", failureReason: "agent_error" }, reviewIncomplete: result?.reason ?? "result-missing" };
      }
      await recordReviewResult(phaseRun.item, { runId: phaseRun.record.runId, review: result, decision: codeReviewDecision(result, ref, bookkeeping, bounds, lens) });
      return phaseRun;
    };
    // The review's drive answers UNSETTLED, in the shape of the in-process retry seam: `retryUntilTerminal`
    // settles what it answers, and the first drive is settled below. A review never carries autonomy
    // (drivePhase drops it for this phase, 222/01); the declaration's is passed as every drive passes it.
    const driveOnce = (record) => drivePhase({ ref, phase: "review", cycle, declaration, autonomous: declaration.autonomous, brief, retryRecord: record, review, transitionOptions, now }, ctx).then(judge);
    let phaseRun;
    if (owed.act === "retry") {
      phaseRun = { item, record: owed.reviewRun, outcome: { outcome: "failed", failureReason: owed.reviewRun.failureReason ?? "agent_error" }, cycle, phase: "review" };
    } else {
      await narrate(`Driving ${ref} — ${lensWords(lens)} pass ${owed.pass} of build ${owed.buildRun.runId}${owed.priorBlockers.length > 0 ? `, a delta over ${owed.priorBlockers.length} prior Blocker(s)` : ""}.`);
      phaseRun = await settleDriven(await driveOnce(null), ctx, settleOptions);
      driven.push(drivenRow(phaseRun));
    }
    if (phaseRun.outcome.outcome === "failed" && phaseRun.record?.state !== "cancelled") {
      const retried = await retryUntilTerminal(phaseRun, { drive: (record) => driveOnce(record), ref, phase: "review", brief, item, transitionOptions }, bookkeeping, { ...options, ctx });
      if (retried.halt != null) return { next: "halt", halt: retried.halt };
      phaseRun = retried.phaseRun;
    }
    if (phaseRun.outcome.outcome === "done") return null;
    return {
      next: "halt",
      halt: {
        act: haltDecision("run-not-retryable", ref, `review:${phaseRun.reviewIncomplete ?? phaseRun.record?.failureReason ?? phaseRun.outcome.outcome}`),
        details: { reviewRun: phaseRun.record?.runId ?? null, failureReason: phaseRun.record?.failureReason ?? null, ...(phaseRun.reviewIncomplete == null ? {} : { reviewIncomplete: phaseRun.reviewIncomplete }) },
      },
    };
  }

  // The refusal as the fix round's findings: one per fired finding, each naming its code and the paths
  // it concerns, or one carrying the refusal's message when the refusal names no finding (an unresolved base).
  function ratchetFindings(error) {
    const fired = Array.isArray(error?.detail?.findings) ? error.detail.findings : [];
    if (fired.length === 0) return [{ code: error.code, path: null, problem: error.message }];
    return fired.map((finding) => ({
      code: finding.code,
      path: [...(finding.paths ?? []), ...(finding.path == null ? [] : [finding.path])].join(", ") || null,
      problem: `${error.message}`,
    }));
  }

  // 228/ADR-001 §4 — THE MOVE TO REVIEW RUNS THE RATCHET, and a refusal is a build that did not reach review,
  // not an error that aborts the cycle: the story stays `in-progress` and goes back to continue as a fix that
  // names the refusal. `ifApplicable` swallows only `status-edge-not-applicable`, so this is the one place a
  // ratchet refusal is caught. It spends no review round: it is an ordinary red build, bounded the way a build
  // that cannot go green is bounded — `work.loop.buildNoProgressRounds` consecutive rounds that leave the same
  // refusal in place halt the loop as `no-progress`. The grade's failing-count bound cannot see it (a build that
  // shrank its contract grades green), so the rounds are counted here, on the refusal itself. No new halt kind
  // and no new knob. Both modes reach it: with code review on, after a clean pass; with it off, when a clean
  // ladder finds the story still `in-progress` after a continue round (the session's own move was refused, or
  // never made), so the loop never crosses to verify on a story that did not reach review.
  // Answers null once the story is in review (or was not movable), else the `{ next, halt? }` to return.
  async function moveStoryToReview({ ref, buildRun, changeBaseline }, bookkeeping, ctx, options) {
    const { narrate = NO_PRINT, now, haltDecision, bounds } = options;
    const refusals = bookkeeping.ratchetRefusals ??= new Map();
    try {
      await invokeRegistered("work:status", { ref, status: "in-review", ifApplicable: true, ...(typeof now === "string" ? { now } : {}) }, ctx);
      refusals.delete(ref);
      return null;
    } catch (error) {
      if (!String(error?.code ?? "").startsWith("ratchet-")) {
        // A board conflict on this status write is the loop's own competing-edit halt, answered exactly as the
        // loop answers one before any act (`boardConflictHalt`: the stop, its conflict and the resync command),
        // falling back to the store refusal's mapping when the store holds no latched conflict. Any other error
        // is not this move's to classify, and is never swallowed.
        if (error?.code !== "work-board-conflict") throw error;
        const held = await boardConflictHalt(ref, ctx);
        if (held != null) return { next: "halt", halt: held };
        const stop = storeStop(error, haltDecision);
        if (stop == null) throw error;
        return { next: "halt", halt: { act: { ...stop, ref }, details: {} } };
      }
      const findings = ratchetFindings(error);
      const signature = findings.map((finding) => `${finding.code}\0${finding.path}`).sort().join("\n");
      const prior = refusals.get(ref);
      const stalls = prior?.signature === signature ? prior.stalls + 1 : 0;
      refusals.set(ref, { signature, stalls });
      const progressBound = bounds?.progressBound;
      const bounded = Number.isSafeInteger(progressBound) && stalls >= progressBound;
      await narrate(bounded
        ? `Moving ${ref} to in-review was refused again (${error.code}); ${stalls} build round(s) left it in place, and the bound is ${progressBound}.`
        : `Moving ${ref} to in-review was refused (${error.code}); the story stays in-progress and goes back to the build.`);
      if (bounded) {
        return {
          next: "halt",
          halt: {
            act: { ...haltDecision("no-progress", ref, "ratchet:refusal-unchanged"), noProgressRounds: stalls, progressBound },
            details: { noProgressRounds: stalls, progressBound, ratchet: [...new Set(findings.map((finding) => finding.code))] },
          },
        };
      }
      bookkeeping.pendingFixes.set(ref, fixTransport({
        buildRun,
        resumeBuildRun: admitResumeBuildRun(buildRun, meshNodeIdOf(ctx.workspace.config)),
        findings,
        changeBaseline,
      }));
      return { next: "continue" };
    }
  }

  // Act on a complete verdict: the recorded decision when there is one, else the decision taken now.
  async function actOnCodeReview(owed, { ref }, bookkeeping, ctx, options) {
    const { narrate = NO_PRINT, now, haltDecision, bounds, lens = CODE_LENS, promote = true } = options;
    const { pendingFixes, reviewRounds, reviewBlockerCounts } = bookkeeping;
    if (!["promote", "evaluate", "fix", "halt"].includes(owed.act)) {
      return { next: "halt", halt: { act: haltDecision("run-not-retryable", ref, `review:${owed.act}`), details: { reviewRun: owed.reviewRun?.runId ?? null } } };
    }
    const decision = owed.act === "promote" ? { act: "promote", workItems: (owed.result?.findings ?? []).map((finding) => ({ finding, disposition: "work-item" })) }
      : owed.act === "evaluate" ? codeReviewDecision(owed.result, ref, bookkeeping, bounds, lens) : owed.decision;
    // The count the decision was taken on: one per defect, however many lenses reported it.
    const blockers = decision.blockerCount ?? owed.result?.blockers?.length ?? 0;
    await narrate(`${capitalised(lensWords(lens))} ${ref} — ${owed.result?.verdict ?? "complete"}, ${blockers} Blocker(s), pass ${owed.reviewRun.brief?.codeReview?.pass ?? owed.pass - 1} on run ${owed.reviewRun.runId}: ${decision.act}${decision.act === "fix" ? ` round ${decision.round} of ${decision.cap}` : decision.act === "halt" ? ` (${decision.stop})` : ""}.`);
    if (decision.act === "promote") {
      if (promote === false) return { next: "verify", workItems: decision.workItems ?? [] };
      const refused = await moveStoryToReview({ ref, buildRun: owed.buildRun, changeBaseline: owed.buildRun.brief?.codeReview?.changeBaseline ?? null }, bookkeeping, ctx, options);
      if (refused != null) return refused;
      return { next: "verify", workItems: decision.workItems ?? [] };
    }
    if (decision.act === "fix") {
      reviewRounds.set(ref, decision.round);
      reviewBlockerCounts.set(blockerKey(ref, lens), decision.blockerCount);
      pendingFixes.set(ref, fixTransport({
        buildRun: owed.buildRun,
        resumeBuildRun: admitResumeBuildRun(owed.buildRun, meshNodeIdOf(ctx.workspace.config)),
        findings: decision.findings,
        changeBaseline: owed.buildRun.brief?.codeReview?.changeBaseline ?? null,
        blocker: decision.blocker,
        blockers: decision.blockers,
        blockerCount: decision.blockerCount,
      }));
      return { next: "continue" };
    }
    return {
      next: "halt",
      halt: {
        act: { ...decision, ref },
        details: { round: decision.round, reviewCap: decision.cap, blockerCount: decision.blockerCount, previousBlockerCount: decision.previousBlockerCount, blockerClasses: decision.blockerClasses, workItems: decision.workItems, reviewRun: owed.reviewRun.runId },
      },
    };
  }

  // ===================== 229/08 — THE ITEM STEPS A PLAN PLACES BEFORE A DRIVE (229/ADR-003 §2) =====================
  //
  // settleItemSteps(act, { facts }, bookkeeping, ctx, options) → null (drive on), `{ halt }`, or `{ parked, halt }`
  //
  // Before the shell drives `act`, the steps the item's plan stands in front of it settle, in the
  // vocabulary's order: the benchmark before `verify`, then each approval that names the step. Neither is a
  // session. A benchmark is the project's configured command (`work.benchmark`), run once per loop run, and
  // exit 0 passes. An approval is the loop's ask on its own run: Approve settles it, Reject halts the item,
  // and an unanswered ask parks as a session's question does. No session is ever asked to settle one, so a
  // model never does, `--autonomous` included. Both runs close `done` — the step ran — and carry their
  // verdict on the brief, which the accept gate reads (`plan-gate.mjs`): a failed benchmark is a halt, never
  // a failed run that rolls the item's status back.
  async function settleItemSteps(act, { facts = {} } = {}, bookkeeping, ctx, options = {}) {
    const due = itemStepsBefore(facts.plan, act.phase);
    if (due == null) return null;
    const item = await resolveItemExact(ctx, act.ref);
    for (const approval of due.benchmarkApprovals) {
      const settled = await settleApproval(item, approval, ctx, options);
      if (settled != null) return settled;
    }
    if (due.benchmark) {
      const failed = await settleBenchmark(item, bookkeeping, ctx, options);
      if (failed != null) return failed;
    }
    for (const approval of due.approvals) {
      const settled = await settleApproval(item, approval, ctx, options);
      if (settled != null) return settled;
    }
    return null;
  }

  const BENCHMARK_PHASE = PLAN_STEP_NAMES.benchmark;
  const APPROVE_PHASE = PLAN_STEP_NAMES.approve;
  const BENCHMARK_CAPTURE_BYTES = 16 * 1024 * 1024;
  const seconds = (ms) => `${Math.round(ms / 1000)} s`;

  // A step's run, minted with its own declaration and the step's record on the brief.
  async function mintStepRun(item, phase, extra, ctx, { resolved, loopRunId, startedAt, declarationFor, now, transitionOptions = null }) {
    const declaration = declarationFor({ ...resolved, loopRunId, phase, cycle: 1, startedAt });
    const { record } = await transitionRunStart(item, { brief: { ...runBrief(declaration), ...extra }, node: meshNodeIdOf(ctx.workspace.config), ...(typeof now === "string" ? { now } : {}) }, transitionOptions ?? transitionOptionsFor(ctx));
    return record;
  }
  async function closeStepRun(item, record, ctx, { now, transitionOptions = null }) {
    return await transitionRunComplete(item, { runId: record.runId, outcome: "done", ...(typeof now === "string" ? { now } : {}) }, transitionOptions ?? transitionOptionsFor(ctx));
  }

  // The benchmark: run once per loop invocation in the project root within its time limit, and recorded on a
  // benchmark run as `pass` or `fail` with its exit code. Which record ACCEPTS an item is the plan gate's rule
  // (FF-22904), so the loop remembers its own pass in its bookkeeping rather than reading that record back.
  async function settleBenchmark(item, bookkeeping, ctx, options) {
    // The ladder is handed its path (FF-12905): a lane's benchmark runs in the lane's tree, the sequential walk's in the primary.
    const { narrate = NO_PRINT, now, haltDecision, worktreePath = ctx.workspace.projectRoot } = options;
    const benchmarked = bookkeeping.benchmarked ??= new Set();
    if (benchmarked.has(item.ref)) return null;
    const benchmark = benchmarkFromConfig(ctx.workspace);
    if (benchmark.configured !== true || benchmark.invalid != null) {
      // The loop refuses this before any session starts; a config edited mid-run still never passes.
      return { halt: { act: haltDecision("benchmark-failed", item.ref, benchmark.invalid != null ? "benchmark:invalid" : "benchmark:unconfigured"), details: { command: null, reason: benchmark.invalid ?? "work.benchmark is not set" } } };
    }
    await narrate(`Running ${item.ref} — benchmark: ${benchmark.line}, time limit ${seconds(benchmark.timeLimitMs)}.`);
    const begun = new Date().toISOString();
    const spawn = ctx.spawnBenchmark ?? spawnBenchmark;
    if (typeof spawn !== "function") throw new TypeError("createStoryCycle: a benchmark needs `benchmarks.spawnBenchmark` (the bounded child-process runner)");
    const ran = await spawn(benchmark.command, benchmark.args, {
      cwd: worktreePath, env: process.env, stdio: ["ignore", "pipe", "pipe"], timeout: benchmark.timeLimitMs, maxBuffer: BENCHMARK_CAPTURE_BYTES,
    });
    const timedOut = ran?.error?.code === "ETIMEDOUT";
    const exitCode = Number.isSafeInteger(ran?.status) ? ran.status : null;
    const result = !timedOut && exitCode === 0 ? "pass" : "fail";
    const record = await mintStepRun(item, BENCHMARK_PHASE, {
      benchmark: {
        command: benchmark.line, result, exitCode, timeLimitMs: benchmark.timeLimitMs, timedOut, startedAt: begun, finishedAt: new Date().toISOString(),
        ...(ran?.signal != null && !timedOut ? { signal: ran.signal } : {}),
        ...(ran?.error != null && !timedOut ? { error: String(ran.error.message ?? ran.error) } : {}),
      },
    }, ctx, options);
    await closeStepRun(item, record, ctx, options);
    const why = timedOut ? `still running at its time limit of ${seconds(benchmark.timeLimitMs)}, stopped` : exitCode == null ? `ended without an exit code${ran?.signal != null ? ` (${ran.signal})` : ""}` : `exit code ${exitCode}`;
    await narrate(`Benchmark ${item.ref} — ${result}: ${benchmark.line}, ${why}, on run ${record.runId}.`);
    if (result === "pass") {
      benchmarked.add(item.ref);
      return null;
    }
    return {
      halt: {
        act: haltDecision("benchmark-failed", item.ref, timedOut ? "benchmark:time-limit" : `benchmark:exit=${exitCode ?? "none"}`),
        details: { command: benchmark.line, ...(timedOut ? { timeLimit: seconds(benchmark.timeLimitMs) } : { exitCode }), benchmarkRun: record.runId },
      },
    };
  }

  // The newest answered ask on a run, as the accept gate reads an approval (`plan-gate.mjs`).
  const lastAnswered = (run) => [...(Array.isArray(run?.asks) ? run.asks : [])].reverse().find((entry) => entry?.answeredAt != null && typeof entry.answer === "string") ?? null;

  // The approval of `before`: settled by an Approve on record, refused by this loop run's Reject, re-entered
  // when its ask still stands, and otherwise asked on a fresh `approve` run. An answer that is neither Approve
  // nor Reject is no decision, and the question is put again on the same run.
  async function settleApproval(item, { before, reason, direct }, ctx, options) {
    const { narrate = NO_PRINT, now, loopRunId, haltDecision, ask, worktreePath = ctx.workspace.projectRoot } = options;
    const evidence = direct && before === "verify"
      ? (await invokeRegistered("work:status", { ref: item.ref, evidence: true }, ctx)).specEvidence
      : null;
    const spec = evidence?.approval;
    if (spec) reason = [reason, ...evidence.questions].filter(Boolean).join("\n");
    const prior = (await readRuns(item))
      .filter(run => !spec || (run.brief?.approve?.spec?.owner === spec.owner &&
        run.brief.approve.spec.revision === spec.revision && run.brief.approve.spec.content === spec.content))
      .filter((run) => run?.brief?.loop?.phase === APPROVE_PHASE && (run.brief?.approve?.before ?? "verify") === before)
      .sort((left, right) => (left.runId < right.runId ? -1 : left.runId > right.runId ? 1 : 0))
      .at(-1) ?? null;
    const refused = (record) => ({
      halt: { act: haltDecision("approval-refused", item.ref, `approve:${before}`), details: { step: before, approvalRun: record.runId, answeredBy: lastAnswered(record)?.by ?? null } },
    });
    if (prior != null && prior.state !== "running") {
      const word = approvalAnswer(lastAnswered(prior)?.answer);
      if (word === "approve") return null;
      // A Reject stands for the loop run it was given in; a later run asks again.
      if (word === "reject" && prior.brief?.loop?.loopRunId === loopRunId) return refused(prior);
    }
    let record = prior?.state === "running" ? prior : null;
    let reenter = record != null && standingAsk(record) != null;
    if (record == null) record = await mintStepRun(item, APPROVE_PHASE, { approve: { before, reason, ...(spec ? { spec } : {}) } }, ctx, options);
    let question = approvalQuestion(before, item.ref, reason);
    for (;;) {
      if (!reenter) await narrate(`Asking ${item.ref} — approve ${before}${reason == null ? "" : ` (${reason})`}: answer with \`aof work answer ${item.ref} "Approve"\` or "Reject".`);
      const waited = await awaitAnswer({ item, record, outcome: { outcome: "needs-input", sessionId: null }, cycle: 1, phase: APPROVE_PHASE, settlementContext: null }, {
        ...ask?.site,
        ref: item.ref,
        phase: APPROVE_PHASE,
        item,
        cwd: worktreePath,
        reenter,
        asked: { question, choices: APPROVAL_CHOICES },
        // The answer settles the step itself; no session is resumed with it.
        drive: async (answer) => ({ item, record, outcome: { outcome: "done", sessionId: null }, cycle: 1, phase: APPROVE_PHASE, answer: answer.text }),
      }, ask?.deps);
      if (waited.parked != null) return { parked: waited.parked, halt: parkedHalt([waited.parked], haltDecision) };
      const word = approvalAnswer(waited.phaseRun.answer);
      if (word == null) {
        question = `"${waited.phaseRun.answer}" is not Approve or Reject. ${approvalQuestion(before, item.ref, reason)}`;
        reenter = false;
        continue;
      }
      await closeStepRun(item, record, ctx, options);
      const settled = (await readRuns(item)).find((run) => run.runId === record.runId) ?? record;
      await narrate(`Approval ${item.ref} — ${before} ${word === "approve" ? "approved" : "rejected"} on run ${record.runId}.`);
      return word === "approve" ? null : refused(settled);
    }
  }

  // A direct build interrupted before grading still owes the whole ladder.
  // Resume on its original baseline only while the owner is ready.
  async function settleResumedReview(review, bookkeeping, ctx, options) {
    const { item, ref, plan, buildRun } = review;
    const next = plan?.direct ? await invokeRegistered("work:next", { scope: ref }, ctx) : null;
    if (plan?.direct && next?.state !== "ready") return { next: "continue" };
    if (!buildRun) return settleReviews(review, bookkeeping, ctx, options);
    return settleStoryCycle({
      item, record: buildRun, phase: "build", cycle: buildRun.brief.loop.cycle,
      changeBaseline: buildRun.brief.codeReview?.changeBaseline ?? null,
    }, bookkeeping, ctx, {
      ...options, next, facts: { plan }, crossToVerify: false,
      gradeBaseline: readGradeBaseline(options.resolved.resume.runs, ref),
    });
  }

  // ===================== THE LADDER: settleStoryCycle =====================
  //
  // settleStoryCycle(phaseRun, bookkeeping, ctx, options) → answer
  //
  //   phaseRun     — a settled `continue` drive: { item, record, outcome, cycle, phase,
  //                  changeBaseline, progressBaseCommit, gradeAbsent, lane? }
  //   bookkeeping  — the shell's maps, MUTATED here exactly as the shell wrote them:
  //                  { pendingFixes, pendingGrades, progressStates, reviewRounds,
  //                    reviewBlockerCounts, cycles, driven }
  //   ctx          — the command ctx whose `workspace` is THE WORKSPACE THE LADDER GRADES IN
  //                  (ADR-003 §2): the primary for the shell, `loadWorkspace(lane)` for a lane.
  //                  Every `work:grade` / `work:validate` / `work:doctor` / sampler invocation
  //                  below runs against it and nothing else.
  //   options      — { crossToVerify, narrate, report, now, input, resolved, loopRunId, startedAt,
  //                    next, facts, gradeBaseline, invokeReviewGate, haltDecision,
  //                    readChangeUnderReview, bounds, declarationFor, hasUat, uatCount,
  //                    transitionOptions, worktreePath, beforeVerify }
  //
  // Answers `{ next: "verify" | "build" | "halt" | "decision", gradeRecord, gradedSummary, halt?, verified?, gated? }`:
  //   "decision" — the owner must revise or stop before the verify step starts.
  //   "build" — a red rung or a failing grade; the fix and the grade ride the bookkeeping maps
  //                and the caller re-drives (the shell on its next tick, the lane in place)
  //   "verify"   — the ladder is clean; under `crossToVerify: true` the verify drive was made
  //                (`verified` is its settled run) and under `false` the caller acts on it
  //   "halt"     — `halt: { act, details }` for the caller to report; NO account line is printed
  //                here (the wave drains its other lanes first, ADR-005 §4)
  async function settleStoryCycle(phaseRun, bookkeeping, ctx, options = {}) {
    const {
      crossToVerify = true,
      narrate = NO_PRINT,
      now,
      input = {},
      resolved,
      loopRunId,
      startedAt,
      next,
      facts = {},
      gradeBaseline = null,
      invokeReviewGate,
      haltDecision,
      requireDecision = (decision) => decision,
      readChangeUnderReview,
      bounds,
      declarationFor,
      hasUat = () => false,
      uatCount = () => 0,
      transitionOptions,
      worktreePath = ctx.workspace.projectRoot,
    } = options;
    const { pendingFixes, pendingGrades, progressStates, reviewRounds, reviewBlockerCounts, cycles, driven } = bookkeeping;
    const { reviewCap, progressBound, progressResetBound } = bounds;
    const ref = phaseRun.item.ref;
    const cycle = phaseRun.cycle;
    const halt = (act, details = {}) => ({ next: "halt", halt: { act, details }, gradeRecord: null, gradedSummary: null });

    let gradeResult = null;
    let gradeFault = null;
    try {
      gradeResult = await invokeRegistered("work:grade", {
        ref,
        run: true,
        claimRun: phaseRun.record.runId,
      }, ctx);
    } catch (error) {
      reportDegrade("loop-progress-grade", error);
      gradeFault = error;
    }
    // A GRADE THAT COULD NOT BE TAKEN IS NOT A REPOSITORY THAT DECLARED NO RUBRIC (54/03 D3).
    // The DECLARATION tells the two apart, read through `work:grade`'s own predicate.
    // THE DELTA, applied ONCE, ahead of every reader below.
    gradeResult = applyGradeBaseline(gradeResult, gradeBaseline);
    const gradeUnavailable = gradeFault != null && declaredRubric(ctx.workspace?.config) != null;
    const failingScenarios = failingCountFromGrade(gradeResult);
    const gradedSummary = gradeSummary(gradeResult);
    const gradedRecord = gradedSummary == null ? null : gradeResult.grade;
    const gradedFindings = gradeFindings(gradeResult);
    // THE ROW OF THE DRIVE THAT WAS GRADED, found by the RUN ID it carries and never by position —
    // and by its REF with it: a run id is unique only within its item (19/ADR-003 — the seq counts
    // that item's runs/), so two wave lanes minting their first run in the same millisecond carry
    // the same id, and an id-only match wrote one lane's grade over the other lane's row.
    if (gradedSummary != null) {
      const index = driven.findIndex((row) => row.ref === ref && row.runId === phaseRun.record.runId);
      if (index >= 0) driven[index] = drivenRow({ ...phaseRun, grade: gradedSummary });
    }
    const priorProgress = progressStates.get(ref) ?? { resets: 0, attemptRun: null, summary: null };
    const attemptRun = priorProgress.attemptRun ?? phaseRun.record;
    const sample = await recordBuildProgress({
      item: phaseRun.item,
      run: attemptRun,
      worktreePath,
      baseCommit: phaseRun.progressBaseCommit,
      failingScenarios,
      at: now ?? new Date().toISOString(),
    }, {
      ...(typeof ctx.sampleWorktreeProgress === "function" ? { sampleWorktreeProgress: ctx.sampleWorktreeProgress } : {}),
      ...(typeof ctx.appendProgressSample === "function" ? { appendProgressSample: ctx.appendProgressSample } : {}),
      ...(typeof ctx.onProgressFault === "function" ? { onFault: ctx.onProgressFault } : {}),
    });

    if (sample != null) {
      const samples = await readProgressSamples(phaseRun.item, attemptRun, {
        ...(typeof ctx.onProgressFault === "function" ? { onFault: ctx.onProgressFault } : {}),
      });
      const progressDecision = decideLoopProgress({
        samples,
        resets: priorProgress.resets,
        maxStalls: progressBound,
        maxResets: progressResetBound,
        evaluateProgressPolicy,
        decideBuildProgress,
      });
      progressStates.set(ref, {
        resets: progressDecision.resets ?? priorProgress.resets,
        attemptRun,
        summary: priorProgress.summary,
      });

      if (progressDecision.act === "halt") {
        return halt({ ...progressDecision, ref }, progressReportFacts({ ...progressDecision, ref }));
      }
      if (progressDecision.act === "reset") {
        progressStates.set(ref, {
          resets: progressDecision.resets,
          attemptRun: null,
          summary: progressDecision.summary,
        });
        pendingFixes.set(ref, fixTransport({
          buildRun: phaseRun.record,
          resumeBuildRun: null,
          findings: [{ code: "progress-reset", summary: progressDecision.summary }],
          changeBaseline: phaseRun.changeBaseline,
          progressContinuation: true,
        }));
        if (gradedRecord != null) pendingGrades.set(ref, gradedRecord);
        return { next: "continue", gradeRecord: gradedRecord, gradedSummary };
      }
      if (progressDecision.act === "continue") {
        const currentNode = meshNodeIdOf(ctx.workspace.config);
        pendingFixes.set(ref, fixTransport({
          buildRun: phaseRun.record,
          resumeBuildRun: admitResumeBuildRun(phaseRun.record, currentNode),
          findings: gradedFindings,
          changeBaseline: phaseRun.changeBaseline,
          progressContinuation: true,
        }));
        if (gradedRecord != null) pendingGrades.set(ref, gradedRecord);
        return { next: "continue", gradeRecord: gradedRecord, gradedSummary };
      }
    }

    const completedRounds = reviewRounds.get(ref) ?? 0;
    const gate = await invokeReviewGate(ref, completedRounds, input, ctx, undefined, narrate);

    // ---- RUNG 3: THE GRADE (54/03; ADR-007 §1, §3) -------------------------------- announced
    // ONLY when a rubric was declared; taken above, read here.
    if (gradedSummary != null) {
      await narrate(
        `Gate work:grade ${ref} — ${gradedSummary.verdict}`
        + `${gradedSummary.codes.length > 0 ? ` (${gradedSummary.codes.join(", ")})` : ""}`
        + `, ${gradedSummary.cases.failed} of ${gradedSummary.cases.total} case(s) failing`
        + `${Number.isSafeInteger(gradeResult?.inherited) && gradeResult.inherited > 0 ? ` (${gradeResult.inherited} inherited, excluded by the baseline)` : ""}.`,
      );
    }

    const gatedFindings = mergeGateFindings(gate, gradedFindings);
    const gradedGate = { ...gate, findings: gatedFindings };
    const gradeAct = gradeRoute(gradeResult);

    // THE SHELL'S OWN REFUSAL DOOR (`requireDecision`) is handed in beside `haltDecision`: a
    // malformed decision throws the same coded refusal here as it did inline.
    const gateDecision = requireDecision(decideLoop({
      scope: resolved.scope,
      level: resolved.level,
      l3Gate: resolved.l3Gate,
      cap: resolved.cap,
      next,
      tasks: facts.tasks,
      // 229/ADR-003 §1 — the item's plan facts ride the gate's decision too (plan-steps.mjs).
      ...(facts.plan !== undefined ? { steps: [...facts.plan.steps], caps: { ...facts.plan.caps } } : {}),
      ...(facts.plan?.direct ? { direct: true } : {}),
      lastPhase: "build",
      cycle,
      gate: gradedGate,
    }));
    if (gateDecision.act?.act === "halt") {
      // CAP EXHAUSTION CARRIES THE RECORD IT COULD NOT CLOSE (ADR-008 §4): this cycle's grade has
      // no successor run to ride, so it is passed as the trailing entry.
      return halt(gateDecision.act, {
        cap: resolved.cap,
        findings: await accumulatedRecord(ctx, ref, loopRunId, { gate, trailing: gradedRecord }),
      });
    }
    // A `fail` RE-DRIVES ON ITS VERDICT, NOT ON ITS ENTRY COUNT (ADR-007 §3, D2).
    if (gatedFindings.length > 0 || gradeAct === "redrive") {
      const reviewDecision = decideReviewGate({
        completedRounds,
        cap: reviewCap,
        hardCap: MAX_REVIEW_ROUNDS,
        previousBlockerCount: reviewBlockerCounts.get(ref),
        findings: gatedFindings,
        ...(Object.prototype.hasOwnProperty.call(gate, "blockerClaims")
          ? { blockerClaims: gate.blockerClaims }
          : {}),
      });
      if (reviewDecision.act === "halt") {
        return halt({ ...reviewDecision, ref }, {
          round: reviewDecision.round,
          reviewCap: reviewDecision.cap,
          blockerClasses: reviewDecision.blockerClasses,
          workItems: reviewDecision.workItems,
        });
      }
      reviewRounds.set(ref, reviewDecision.round);
      if (reviewDecision.blockerCount > 0) reviewBlockerCounts.set(ref, reviewDecision.blockerCount);
      const changeUnderReview = typeof ctx.readChangeUnderReview === "function"
        ? await ctx.readChangeUnderReview(worktreePath, phaseRun.changeBaseline)
        : await readChangeUnderReview(worktreePath, phaseRun.changeBaseline);
      const currentNode = meshNodeIdOf(ctx.workspace.config);
      pendingFixes.set(ref, fixTransport({
        buildRun: phaseRun.record,
        resumeBuildRun: admitResumeBuildRun(phaseRun.record, currentNode),
        findings: gatedFindings,
        changeUnderReview,
        changeBaseline: phaseRun.changeBaseline,
        blocker: reviewDecision.blocker,
        blockers: reviewDecision.blockers,
        blockerCount: reviewDecision.blockerCount,
      }));
      if (gradedRecord != null) pendingGrades.set(ref, gradedRecord);
      return { next: "continue", gradeRecord: gradedRecord, gradedSummary };
    }

    // THE LADDER IS CLEAN THROUGH RUNG 2 AND THE GRADE FOUND NOTHING FAILING. The one routing
    // answer left is rung 3's `indeterminate`, which HALTS — and so does a grade that could not
    // be taken at all. Neither fabricates a record.
    if (gradeAct === "halt" || gradeUnavailable) {
      // The summary rides the halt: the wave narrates it, and a null would read "no rubric declared".
      return {
        ...halt(haltDecision("grade-indeterminate", ref, gradeStopProducer(gradeStopCode(gradeResult))), gradedSummary == null
          ? { unavailable: String(gradeFault?.message ?? gradeFault ?? "the grade could not be taken") }
          : { verdict: gradedSummary.verdict, codes: gradedSummary.codes, cases: gradedSummary.cases, ...gradeExitFacts(gradeResult) }),
        gradedSummary,
      };
    }

    // 222/02 (ADR-003) — THE CHEAP RUNGS ARE CLEAN, SO THE PAID ONE MAY RUN: with code review on for
    // this run, a loop-built story crosses to verify only through a clean independent pass. A pass
    // with Blockers re-drives continue, under the same review budget the ladder's findings spend.
    // 229/ADR-003 §3 — per item: a plan's code-review step reviews its own story, never a neighbour.
    // 229/08 (ADR-003 §2) — and a plan's security review after it, the same lifecycle with the security lens.
    const storyType = phaseRun.item?.type ?? next?.type;
    const lenses = phaseRun.phase === "build" ? buildLenses(storyType, facts.plan, resolved) : [];
    const reviewOwed = lenses.length > 0;
    if (reviewOwed) {
      const reviewed = await settleReviews({ item: phaseRun.item, ref, lenses, plan: facts.plan, approvals: facts.plan?.approvals ?? [] }, bookkeeping, ctx, options);
      if (reviewed.next !== "verify") return { ...reviewed, gradeRecord: gradedRecord, gradedSummary };
    }

    // 228/ADR-001 §4 — WITH CODE REVIEW OFF the session makes the move to in-review itself, and a refusal there
    // leaves the story in-progress under a clean ladder. The loop does not cross to verify on a story that did
    // not reach review: it makes the move, which runs the ratchet, and a refusal is the same counted red build.
    if (phaseRun.phase === "build" && !reviewOwed && phaseRun.item?.type === "story") {
      const refused = await moveStoryToReview({ ref, buildRun: phaseRun.record, changeBaseline: phaseRun.changeBaseline }, bookkeeping, ctx, options);
      if (refused != null) return { ...refused, gradeRecord: gradedRecord, gradedSummary };
    }

    await checkDirectPlan(ref, facts.plan, invokeRegistered, ctx);
    if (facts.plan?.direct) {
      bookkeeping.completedBuilds.add(ref);
      await options.stopSource?.poll?.();
      if (options.stopSource?.level?.() >= 1) return { next: "verify", gradeRecord: gradedRecord, gradedSummary };
    }
    if (crossToVerify !== true) {
      return { next: "verify", gradeRecord: gradedRecord, gradedSummary };
    }

    // A build can change the owner's decisions. Check before spending any verify step
    // or cycle, including when an answered build crosses here during resume.
    const gated = await options.beforeVerify?.(ref);
    if (gated?.halt || gated?.reroute) return { next: "decision", gated, gradeRecord: gradedRecord, gradedSummary };

    // 229/08 (ADR-003 §2) — the steps the plan places before verify settle first here too: an approval of the
    // story's verify is asked, and an unanswered one parks as the verify session's own question would.
    const stepped = await settleItemSteps({ ref, phase: "verify" }, { facts }, bookkeeping, ctx, options);
    if (stepped != null) return { ...halt(stepped.halt.act, stepped.halt.details), gradeRecord: gradedRecord, gradedSummary, ...(stepped.parked == null ? {} : { parked: stepped.parked }) };

    // A clean deterministic gate immediately crosses to verify; asking work:next here would
    // offer the unchanged story and choose continue.
    const verifyKey = `${ref}\0verify`;
    const verifyCycle = (cycles.get(verifyKey) ?? 0) + 1;
    cycles.set(verifyKey, verifyCycle);
    const verifyDeclaration = declarationFor({ ...resolved, loopRunId, phase: "verify", cycle: verifyCycle, startedAt });
    // A PASSING GRADE PUTS NOTHING ON A RE-DRIVE, BECAUSE THERE IS NO RE-DRIVE — and it is still
    // recorded, on the successor run this grade caused to start (ADR-008 §3).
    const verifyBrief = runBrief(verifyDeclaration, { grade: gradedRecord });
    if (facts.plan?.direct) verifyBrief.deliveryRevision = facts.plan.revision;
    // THE CROSS TO VERIFY IS A DRIVE, so it announces itself like one.
    await narrate(`Driving ${ref} — verify, cycle ${verifyCycle} of ${resolved.cap}, ${resolved.level}.`);
    let verified = await drivePhase({ ref, phase: "verify", cycle: verifyCycle, declaration: verifyDeclaration, autonomous: verifyDeclaration.autonomous, brief: verifyBrief, now }, ctx);
    verified = await settleDriven(verified, ctx, { now, narrate, ...(transitionOptions == null ? {} : { transitionOptions }) });
    driven.push(drivenRow(verified));
    // 130/02 — the settled verify rides EVERY answer from here, a halt's included, so the caller's
    // read of the stop source (settle → interrupt → needs-input, at this site as at the others) can
    // name the run it stands over.
    if (verified.outcome.outcome === "needs-input") {
      // 131/03 (task 01, ruling 9) — A STOP ALREADY STANDING OPENS NO ASK: the caller's read of the
      // source halts `operator-interrupt` naming the session, as before. Otherwise the verify waits
      // on the operator in this process and resumes the same run with the answer.
      await options.stopSource?.poll?.();
      if ((options.stopSource?.level?.() ?? 0) >= 1) {
        // The halt is spelled by `ask.mjs`'s `parkedHalt` alone (FF-13105); nothing parked, so its
        // details stay the session this halt names.
        const { act } = parkedHalt([{ ref, runId: verified.record?.runId ?? null, askedAt: null }], haltDecision);
        return { ...halt(act, { sessionId: verified.outcome.sessionId }), verified };
      }
      const waited = await awaitAnswer(verified, {
        ...options.ask?.site,
        drive: (answer) => drivePhase({ ref, phase: "verify", cycle: verifyCycle, declaration: verifyDeclaration, autonomous: verifyDeclaration.autonomous, brief: verifyBrief, retryRecord: verified.record, answer, now }, ctx),
        ref,
        phase: "verify",
        item: verified.item,
        cwd: worktreePath,
      }, options.ask?.deps);
      if (waited.parked != null) {
        const questionHalt = parkedHalt([waited.parked], haltDecision);
        return { ...halt(questionHalt.act, questionHalt.details), verified, parked: waited.parked };
      }
      verified = await settleDriven(waited.phaseRun, ctx, { now, narrate, ...(transitionOptions == null ? {} : { transitionOptions }) });
      driven.push(drivenRow(verified));
    }
    if (verified.outcome.outcome === "done" && hasUat(facts.tasks?.tasks ?? [])) {
      return { ...halt(haltDecision("uat-gate", ref, "work:tasks:counts.uat"), { uatCount: uatCount(facts.tasks?.tasks ?? []) }), verified };
    }
    return { next: "verify", gradeRecord: gradedRecord, gradedSummary, verified };
  }

  // reenterPrimaryAsks — 131/03 (ADR-004 §5, task 04): the `--resume` re-entry of the PRIMARY's runs
  // still waiting on a human. Stale ask files are swept first (a file whose run is not running, in the
  // primary or its ref's lane, is cleared). Every in-scope running run whose last ask is unanswered and
  // has no live owner (ruling 13: parked, or stale) is re-entered through the composer — the answered
  // first, then the rest, each in `askedAt` order (ruling 12). An answered one is re-driven under its
  // own record, settled, retried as a first drive would be, and a finished build is graded through the
  // ladder (ruling 16). Answers `{ halt }` (null to walk on), or `{ stopped }` when a stop parked a wait.
  async function reenterPrimaryAsks({ ctx, resumedAutonomous, primaryRoot, scope, items, park, parkUat, ask, bookkeeping, ladderOptions, input, stalenessMs, ownerHorizon = null, narrate, factsFor: readFacts }) {
    const { dir } = ask.deps;
    await sweepStaleAsks({
      dir,
      workspaceId: ask.site.workspaceId,
      inScope: (ref) => loopScopeIncludes(scope, ref),
      runsFor: (ref) => runsBehindAsk({ ctx, primaryRoot, ref }),
      narrate,
    });
    const nowMs = Date.parse(input.now ?? new Date().toISOString());
    const pairs = [];
    for (const item of items) {
      for (const run of await readRuns(item)) {
        // 229/08 — an approval has no session to re-drive: its own step re-enters its wait when the walk reaches it.
        // 237 — nor has a decision finding: the decision coordinator answers it at the walk's refine boundary.
        if (run.state !== "running" || run.brief?.wave != null || standingAsk(run) == null || run.brief?.loop?.phase === APPROVE_PHASE
          || run.brief?.phase === "decision-resolution") continue;
        if (liveOwnerHolds(run, { stalenessMs, nowMs, ownerHorizon })) continue;
        pairs.push({ item, run, file: await readAsk(dir, run.runId) });
      }
    }
    const parked = [];
    let halt = null;
    let stopped = null;
    let gated = null;
    await reenterStandingAsks(pairs, async ({ item, run }) => {
      if (halt != null || stopped != null || gated != null) return;
      const declaration = { ...run.brief?.loop, ...(resumedAutonomous === true ? { autonomous: true } : {}) };
      const phase = declaration?.phase ?? "build";
      const cycle = Number.isInteger(declaration?.cycle) ? declaration.cycle : 1;
      // 143/01 — a re-entered break-down refine keeps its cascade: the answer resumes the same
      // session, but a RETRY starts a fresh one from the composed prompt, which must carry it.
      const all = isWholeItemCascade({ refine: declaration?.refine, phase, type: item.type });
      const redrive = async (retryRecord, answer = null) => {
        if (phase === "repair" && retryRecord.runId !== run.runId) {
          const options = { env: ctx.globalWorkStoreOptions?.env };
          await copyFile(loopRepairFilePath(run.runId, options), loopRepairFilePath(retryRecord.runId, options));
        }
        return drivePhase({ ref: item.ref, phase, cycle, declaration, brief: run.brief, retryRecord, answer, all, autonomous: declaration.autonomous, now: input.now }, ctx);
      };
      const waiting = { item, record: run, outcome: { outcome: "needs-input", sessionId: run.sessionId }, cycle, phase, settlementContext: null, changeBaseline: null, progressBaseCommit: null, gradeAbsent: null };
      const waited = await awaitAnswer(waiting, { ...ask.site, drive: (answer) => redrive(run, answer), ref: item.ref, phase, item, cwd: primaryRoot, reenter: true }, ask.deps);
      if (waited.parked != null) {
        if (ask.deps.stopping()) stopped = { ref: item.ref, drive: waiting, parked: [waited.parked] };
        else parked.push(waited.parked);
        return;
      }
      let settled = await settleDriven(waited.phaseRun, ctx, { now: input.now, narrate });
      bookkeeping.driven.push(drivenRow(settled));
      if (settled.outcome.outcome === "failed") {
        // 229/ADR-003 §5 — a re-entered step keeps its own budget as its retry ceiling.
        const stepCap = (await readFacts({ ref: item.ref, type: item.type ?? "story", state: "ready", path: item.dir }, ctx)).plan?.caps?.[phase];
        const retried = await retryUntilTerminal(settled, { drive: redrive, ref: item.ref, phase, brief: run.brief }, bookkeeping, { ...ladderOptions, now: input.now, ...(stepCap != null ? { cap: stepCap } : {}) });
        settled = retried.phaseRun;
        if (retried.parked != null) { parked.push(retried.parked); return; }
        if (retried.halt != null) { halt = retried.halt; return; }
      }
      if (settled.outcome.outcome === "done" && phase === "build") {
        const next = { ref: item.ref, type: item.type ?? "story", state: "ready", path: item.dir };
        const graded = await settleStoryCycle(settled, bookkeeping, ctx, { ...ladderOptions, crossToVerify: ladderOptions.resolved?.holdVerify !== true, now: input.now, next, facts: await readFacts(next, ctx) });
        if (graded.gated) gated = graded.gated;
        else if (graded.parked != null) parked.push(graded.parked);
        else if (resumedAutonomous && graded.halt?.act.stop === "uat-gate") await parkUat(item.ref, item.type, graded.halt.details.uatCount);
        else if (graded.next === "halt") halt = graded.halt;
      } else if (resumedAutonomous && phase === "verify" && item.type === "story" && settled.outcome.outcome === "done") {
        const facts = await readFacts({ ref: item.ref, type: item.type, state: "ready" }, ctx);
        const count = ladderOptions.uatCount(facts.tasks?.tasks ?? []);
        if (count > 0) await parkUat(item.ref, item.type, count);
      }
    });
    if (resumedAutonomous) {
      for (const entry of parked) park(entry);
    }
    if (gated != null) return { gated };
    if (stopped != null) return { stopped: true, ...stopped };
    if (halt != null) return { halt };
    return { halt: !resumedAutonomous && parked.length > 0 ? parkedHalt(parked, ladderOptions.haltDecision) : null };
  }

  return Object.freeze({
    LOOP_FIX_TRANSPORT_KEYS,
    accumulatedRecord,
    admitResumeBuildRun,
    applyGradeBaseline,
    boardConflictHalt,
    budgetElapsedMs,
    drivePhase,
    drivenRow,
    failingCountFromGrade,
    fixTransport,
    gradeFindings,
    gradeRoute,
    gradeStopCode,
    gradeStopProducer,
    gradeSummary,
    measureGradeBaseline,
    mergeGateFindings,
    progressReportFacts,
    readGradeBaseline,
    recordBuildProgress,
    reenterPrimaryAsks,
    repairLaneHalt,
    retryUntilTerminal,
    runBrief,
    settleCodeReview,
    settleReviews,
    settleResumedReview,
    settleItemSteps,
    settleApproval,
    settleDriven,
    settleStoryCycle,
    transitionOptionsFor
  });
}
