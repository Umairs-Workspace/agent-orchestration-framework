// work:drive-<phase> — the executor half of the phase door/driver split.
//
// The existing work:<phase> commands decide WHERE an act belongs. These commands
// deliberately make no such decision: they run one local interactive agent
// session, type one phase directive, and surface the driver's terminal outcome.
//
// WHY IT IS REGISTERED — the comment that stood above this module's entry in `src/command-core.mjs`,
// moved here unedited (119/02, FF-11908: the registry cites, it does not explain).
//
//   milestone 53 / story 02 — the code-owned loop shell and its three local
//   phase executors. The existing work:<phase> doors above still decide WHERE;
//   these additive commands execute only when the loop explicitly selects them.

import { commandError } from "@aof/contracts/error";
import { assertNoRenamedConfigKeys } from "@aof/contracts/legacy-run-values";

// F-09 (`VERIFICATION.md`, blocker — 2026-08-21) — the run fact is reached through the
// TRANSITION SEAM, never the bare store. 68/01 first wired this command straight to
// `startRun`/`completeRun`, which made it a second, unledgered path to the same fact and
// turned milestone 42's `arch/m42-d2` + `arch/m42-d4-port1` red: those controls say the
// fact never lands without its event, so a mint or a settle that skips the seam raises no
// `run.started`/`run.completed` and inherits none of the declared cascade. Ported to the
// same doors the sibling caller (`src/mesh/worker-execution.mjs`) has always used.

import { attemptDeadlines, loopAutoApproveFromConfig, loopBoundsFromConfig, loopPhaseRuntimesSettingFromConfig, executionForPhase, phaseChoiceOf } from "@aof/contracts/loop-bounds";
import { runDeadlinePolicy } from "../engine.mjs";
import { validateNativeAssets } from "./runtime-assets.mjs";
import { createLoopSessionStreams } from "../loop-session-stream.mjs";
import { sessionAgentMode } from "@aof/contracts/agent-mode";
import { CODE_LENS, SECURITY_LENS } from "../plan-steps.mjs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { access, readFile, realpath } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// Core supplies application services; creating this interface starts no work.
export function createPhaseDrivers({
  assess,
  checkDecisions,
  decisionInputs,
  sessionDriver,
  trust,
  briefCompiler,
  sessions,
  diagnostics,
  runs,
  askRequests,
  heartbeats,
  transitions,
  attribution,
  sessionCapture,
  items,
  transcripts,
  spend, runtimeSession, nativeAsks, execution,
  snapshots = {},
  loopSession = null
}) {
  const { driveInteractiveClaudeSession, INTERACTIVE_COMMAND_READY_DELAY_MS } = sessionDriver;
  const { ensureWorktreeTrusted, ensureRepositoryApproved, repositoryRootOf, readRepositoryApprovals } = trust;

  // 215 — the lane's trust: the worktree's own entry, as since F24 (Q4), then, only when this person's
  // `work.loop.autoApprove` resolves on, the main checkout's trust and the MCP decisions it names. Q4
  // keeps the worktree write because it trusts one worktree and never the repository; a drive that
  // runs IN the main checkout (a sequential loop) would trust the repository with it, which only the
  // opt-in may do (Q2), so there it is written only under the opt-in. A malformed opt-in resolves null
  // and was refused at the launch; here it reads as off.
  const isMainCheckout = async (cwd) => {
    const root = await repositoryRootOf(cwd);
    return root != null && root === await realpath(cwd).catch(() => null);
  };
  const laneTrust = (workspace) => async (cwd) => {
    const autoApprove = loopAutoApproveFromConfig(workspace);
    if (autoApprove?.trust === true) {
      await ensureWorktreeTrusted(cwd);
      await ensureRepositoryApproved(cwd, autoApprove);
      return;
    }
    if (!(await isMainCheckout(cwd))) await ensureWorktreeTrusted(cwd);
  };
  // A decision reviewer cannot answer Claude's interactive trust prompt. Verify the
  // main checkout after applying the same opt-in policy as the code reviewer.
  const prepareClaudeReview = (workspace) => async (cwd) => {
    await laneTrust(workspace)(cwd);
    if (await isMainCheckout(cwd) && !(await readRepositoryApprovals(cwd)).trusted) {
      throw commandError("Claude will stop at the trust screen. Open Claude in this checkout to review trust or run aof work auto-approve --trust before retrying.", "decision-review-trust", 409);
    }
  };
  const { compileBriefForItem } = briefCompiler;
  const { normalizeEffort, resolveSessionLaunch, THINKING_UNKNOWN_LEVEL, thinkingUnknownLevelMessage } = sessions;
  const { reportDegrade } = diagnostics;
  const { readRuns, recordSessionId } = runs;
  const { ASK_STATES, readAsk } = askRequests;
  const { readConsumedHeartbeatAt } = heartbeats;
  const { transitionRunStart, transitionRunComplete } = transitions;
  const { buildRunAttribution } = attribution;
  const { captureSessionIdOnRecord } = sessionCapture;
  const { resolveItemExact, requireLocalCheckout } = items;
  const { claudeProjectsDir } = transcripts;
  const { settleSpendFromTranscript, snapshotTranscriptTree } = spend;

  // 147/02 — `repair` is the FOURTH phase driver: the session a lane halt is handed to. It is a
  // driver, not a session phase — `SESSION_PHASES` stays three, and a repair resolves its model and
  // effort as `build` does (ADR-004 §4's lend reads build's row for it).
  // 229/04 (ADR-005 §1) — `assess` is the judgement half of an item's assessment: a fresh session typing
  // `/aof:assess <ref>`. Like repair it is a driver, not a session phase: it runs on refine's choice.
  const PHASES = Object.freeze(["refine", "build", "verify", "repair", "review", "assess"]);
  const sessionPhaseOf = (phase) => (["repair", "review"].includes(phase) ? "build" : phase === "assess" ? "refine" : phase);

  // 162/ADR-001 §3 + §5, ADR-002 §2 — a loop drive streams its session through this node's own
  // daemon; the producer has its own module (F-02), the drive only opens it and hangs it on its hooks.
  const { openLoopStream, withLoopStream } = createLoopSessionStreams({ loopSession, readRuns, reportDegrade });

  // ── THE INDEPENDENT REVIEW (222/01, ADR-001 + ADR-002) ──
  //
  // A review runs the installed review procedure in a FRESH session on the runtime its own choice
  // selects — Claude through the PTY driver, Codex through the native driver — and never resumes the
  // maker's or an earlier reviewer's conversation. It is handed the build's captured change (on a
  // delta pass, the fix delta and the prior Blockers) and a run-scoped report file, and its verdict
  // is what that report validates to: an exit alone, or a missing, stale or mismatched report, is an
  // incomplete pass. The drive records the verdict on the review run and moves no status.
  // Loaded on a review's first pass only: no other phase, and no other verb, evaluates it.
  let reviewModule = null;
  async function reviewKit() {
    if (reviewModule == null) {
      const loaded = await import("../review-result.mjs");
      reviewModule = { ...loaded, change: loaded.createReviewChange({ treeKey: snapshots.treeKey ?? (async () => ({ ok: false, reason: "no snapshot service" })), reportDegrade }) };
    }
    return reviewModule;
  }
  const REVIEWABLE_TYPES = Object.freeze(["story", "task"]);
  // 222/02 (ADR-003) — a build the loop drives with code review on is told so in its environment:
  // the loop moves the story to in-review after its independent review, so the maker leaves it.
  // 229/08 — and so is one whose build owes any review lens (a plan's security review alone), by its brief.
  const loopOwnsReviewMove = (record) => record?.brief?.loop?.codeReview?.on === true || (Array.isArray(record?.brief?.codeReview?.lenses) && record.brief.codeReview.lenses.length > 0);
  const loopCodeReviewEnv = (record, phase) => (phase === "build" && loopOwnsReviewMove(record) ? { AOF_LOOP_CODE_REVIEW: "1" } : {});

  // The review's plan: the recorded one on a lent run, the loop's lend, else resolved here through the
  // central resolver — the same one the loop uses — with code review as its own phase whenever a
  // review choice or `work.agents.codeReview` names one. A choice no runtime can launch is refused
  // here, before any run is minted or any session spawned.
  async function resolveReviewPlan(input, ctx, recorded) {
    const choice = {
      ...(typeof input.model === "string" && input.model.length > 0 ? { model: input.model, modelFlag: "--model" } : {}),
      ...(typeof input.thinking === "string" && input.thinking.length > 0 ? { effort: input.thinking === "extra-high" ? "xhigh" : input.thinking, effortFlag: "--thinking" } : {}),
    };
    if (recorded != null) return execution.resolveExecutionResume(recorded, { runtime: input.runtime, choices: Object.keys(choice).length > 0 ? { review: choice } : {} });
    if (ctx.loopDrive?.execution != null) return execution.validateExecutionEnvelope(ctx.loopDrive.execution);
    const config = ctx.workspace?.config;
    const review = Object.keys(choice).length > 0 || execution.codeReviewSetting(config) != null;
    const choices = review ? { review: choice } : {};
    const runtimes = execution.resolvePhaseRuntimes(config, input.runtime, { choices, allowUnproven: true, review });
    const needsCodex = Object.values(runtimes).some((selected) => selected.runtime === "codex");
    // A review that runs on Codex refuses a missing native asset first: that answer is free, and the
    // capability probe below starts the Codex CLI.
    if ((runtimes.review ?? runtimes.build)?.runtime === "codex") await validateNativeAssets(ctx.workspace.projectRoot, "review", config, { managedCodexAssets: execution.managedCodexAssets, lens: input.lens });
    const base = ctx.agentSessionDriverOptions ?? {};
    const capabilities = needsCodex ? { codex: await runtimeSession.inspectCapabilities("codex", { ...base, cwd: ctx.workspace.projectRoot, env: base.env ?? process.env }) } : {};
    return execution.resolveExecution(config, { runtime: input.runtime, choices, capabilities, review });
  }

  // `--review <file>` — the review transport across the process boundary: `{ buildRun, changeBaseline,
  // priorBlockers, lens }` (`lens` since 229/08: "security" for the plan's security review). Every way it fails to be a JSON object is `drive-review-unreadable`, before any mint.
  async function readReviewFile(file) {
    let parsed;
    try {
      parsed = JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      throw commandError(`The review file "${file}" could not be read as a JSON object: ${error?.message ?? String(error)}`, "drive-review-unreadable", 400);
    }
    if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw commandError(`The review file "${file}" must hold a JSON object (the review transport).`, "drive-review-unreadable", 400);
    }
    return parsed;
  }

  // Before the session: capture the change under review and the tree the review must leave as it
  // found it, and compose the launch text. The pass identity is what the report must echo.
  function directBrief(phase, fix) {
    const blockers = fix?.blockers ?? (fix?.blocker ? [fix.blocker] : []);
    return { phase, ...(phase === "build" && blockers.length ? { review: { admittedBlockerClaims: blockers } } : {}) };
  }

  async function prepareReview({ item, ctx, command, runId, source }) {
    const cwd = ctx.workspace.projectRoot;
    const { change: reviewChange, REVIEW_RESULT_ENV, composeReviewInput, reviewResultPath } = await reviewKit();
    const lens = typeof source?.lens === "string" ? source.lens : null;
    const change = source?.capturedChange ?? await reviewChange.captureReviewChange(cwd, source?.changeBaseline ?? null);
    const before = (await reviewChange.snapshot(cwd))?.tree ?? null;
    const resultFile = reviewResultPath(cwd, runId);
    const buildRun = source?.buildRun ?? null;
    const expected = { ref: item.ref, buildRunId: buildRun?.runId ?? null, changeId: change?.changeId ?? null, reviewRunId: runId };
    const text = composeReviewInput(command, { ref: item.ref, buildRun, change, reviewRunId: runId, resultFile, priorBlockers: source?.priorBlockers ?? [], lens });
    return { change, before, resultFile, expected, text, lens, sealed: source?.sealed != null, env: { [REVIEW_RESULT_ENV]: resultFile } };
  }

  // After the session: prove the tree outside the work records is untouched, validate the report,
  // and record the verdict on the (still running) review run.
  async function settleReview({ item, ctx, runId, prepared, outcome }) {
    const cwd = ctx.workspace.projectRoot;
    const { change: reviewChange, reviewModifiedPaths, reviewWritableRoots, settleReviewResult, withLens } = await reviewKit();
    const after = prepared.before == null ? null : (await reviewChange.snapshot(cwd))?.tree ?? null;
    const changed = after == null ? null : await reviewChange.changedPaths(cwd, prepared.before, after);
    const modifiedPaths = changed == null ? null : reviewModifiedPaths(changed, reviewWritableRoots({ projectRoot: cwd, workDir: ctx.workspace.workDir }));
    // 229/08 — a lens pass's verdict carries its lens, complete or not (the accept gate reads it).
    let verdict = await settleReviewResult({ file: prepared.resultFile, expected: prepared.expected, sessionOutcome: outcome, modifiedPaths, reportDegrade });
    if (prepared.sealed && verdict.status === "complete") {
      try {
        const current = await snapshots.reviewCapture.recover(item, await readRuns(item), null);
        if (current?.buildRun?.runId !== verdict.buildRunId || current.changeBaseline + ".." + current.sealed.after !== verdict.changeId) {
          verdict = { status: "incomplete", reason: "result-stale" };
        }
      } catch (error) {
        if (error.code !== "review-capture-unavailable") throw error;
        verdict = { status: "incomplete", reason: "result-stale" };
      }
    }
    const review = withLens(verdict, prepared.lens);
    await runs.recordReviewResult(item, { runId, review });
    return review;
  }

  async function phaseInstruction(phase, item, ctx, recorded, dryRun) {
    const suffix = await decisionInstruction(phase, item, ctx, recorded, dryRun);
    // Match on every launch, including warm fixes that omit the tree context.
    // An answered question still resumes with the operator's answer alone.
    const guidance = await briefCompiler.guidanceBrief?.(ctx.workspace, { ref: item.ref, phase });
    return guidance?.text ? suffix + "\n" + guidance.text : suffix;
  }

  async function decisionInstruction(phase, item, ctx, recorded, dryRun) {
    if (item.type === "milestone" && ["build", "verify"].includes(phase) && assess) {
      const preview = await assess({ ref: item.ref, dryRun: true }, ctx);
      if (!dryRun && preview.current === false) {
        throw commandError("Reassess " + item.ref + " before dispatching " + phase + ".", "plan-changed", 409);
      }
      if (preview.plan?.assessed?.delivery === "spec") {
        return "\nDelivery is spec. Work directly on " + item.ref + " against SPEC.md and its recorded plan. " +
          "Skip the story walk and breakdown. Preserve STATE.md, decisions and outstanding checks. Do not invent child stories.";
      }
    }
    if (phase !== "refine") return "";
    const gate = await checkDecisions?.(ctx, item, { inspect: true, choice: recorded?.brief?.loop?.decisionReview });
    if (!gate) return "";
    if (gate.returned.length) {
      const sentence = text => String(text).trim().replace(/\.$/u, "") + ".";
      const findings = (gate.returnedFindings ?? []).map(f => "\n- " + f.id + " on " + f.decisionId + " (" + f.citation + "): " + f.question
        + " Affected: " + sentence(f.affected) + " Consequence: " + sentence(f.consequence));
      return " --revise-decisions " + gate.returned.join(",") + (findings.length ? "\nReturned findings:" + findings.join("") : "");
    }
    if (gate.subject.owed) throw commandError(gate.message, "decision-review-missing", 409);
    if (item.type !== "milestone") return "";
    return gate.checkpoint || gate.subject.state !== "deferred" ? " --after-decide" : " --decide-only";
  }

  async function driveNative(phase, item, input, ctx, recorded, autonomous, { reviewPlan, reviewSource, deadlinePolicy }) {
    const managedRunId = input.run ?? ctx.loopDrive?.runId ?? null;
    const base = ctx.agentSessionDriverOptions ?? {};
    const cwd = ctx.workspace.projectRoot, env = base.env ?? process.env;
    const reviewing = phase === "review";
    const choicePhase = reviewing ? "review" : sessionPhaseOf(phase);
    const { procedure, role, roleInstructions, reviewGuidance } = await validateNativeAssets(cwd, phase, ctx.workspace.config, { managedCodexAssets: execution.managedCodexAssets, lens: reviewSource?.lens });
    const supplied = { ...(input.model == null ? {} : { model: input.model }), ...(input.thinking == null ? {} : { effort: input.thinking === "extra-high" ? "xhigh" : input.thinking }) };
    let selected = reviewing ? reviewPlan : recorded == null ? ctx.loopDrive?.execution ?? null : execution.resolveExecutionResume(recorded, { ...(input.runtime == null ? {} : { runtime: input.runtime }), choices: { [choicePhase]: supplied } });
    if (selected == null) {
      const capabilities = await runtimeSession.inspectCapabilities("codex", { ...base, cwd, env });
      selected = execution.resolveExecution(ctx.workspace.config, { runtime: input.runtime, choices: { [choicePhase]: supplied }, capabilities: { codex: capabilities } });
    }
    selected = executionForPhase(execution.validateExecutionEnvelope(selected), choicePhase);
    if (selected.runtime !== "codex") throw commandError("The native drive differs from the recorded runtime", "execution-resume-conflict", 409);
    // 222/01 — a review runs on its own pinned entry; a plan written before 222 answers with build's.
    const sessionPhase = reviewing && selected.phases.review != null ? "review" : sessionPhaseOf(phase);
    const halt = input.halt ?? null;
    if (phase === "repair") {
      if (!halt) throw commandError("A repair requires its hand-over file", "drive-repair-halt-required", 400);
      await readHaltFile(halt);
    }
    const fileAnswer = input.answer ? await readAnswerFile(input.answer) : null;
    const answer = fileAnswer ?? (ctx.loopDrive?.answer == null ? null : { ...ctx.loopDrive.answer, state: ASK_ANSWERED });
    if (answer != null) await admitAnswer(answer, { lentRunId: managedRunId, item });
    const fixSource = answer == null ? (input.fix ? await readFixFile(input.fix) : ctx.loopDrive?.fix) : null;
    const fix = phase === "build" && fixSource?.buildRun ? fixSource : null;
    const all = input.all === true || ctx.loopDrive?.all === true;
    if (phase === "build" && !input.dryRun) await checkDecisions?.(ctx, item, { choice: recorded?.brief?.loop?.decisionReview });
    const command = phaseCommand(phase, item.ref, sessionAgentMode(ctx.workspace, phase), { all, autonomous: autonomous && !reviewing, halt, decide: input.decide ?? ctx.loopDrive?.decide ?? null }).replace(`/aof:${phase}`, `$aof-${phase}`) + await phaseInstruction(phase, item, ctx, recorded, input.dryRun);
    const choice = selected.phases[sessionPhase];
    if (input.dryRun === true) return { ref: item.ref, phase, command, execution: selected, effort: { level: choice.effort, source: choice.effortSource }, model: { id: choice.model, source: choice.modelSource } };
    const briefItem = ctx.loopDrive?.briefItem ?? item;
    const context = await compileBriefForItem({ itemRef: briefItem.ref, phase, itemType: briefItem.type, itemDir: briefItem.dir, milestoneDir: briefItem.type === "story" ? path.dirname(path.dirname(briefItem.dir)) : briefItem.dir });
    let resumeSessionId = answer?.sessionId ?? null, coldStartReason;
    const pendingDecision = [recorded, fix?.buildRun].some(run => run?.asks?.some(ask => ask.answeredAt == null));
    if (answer == null && pendingDecision) throw commandError("Answer the pending native question before starting another phase or cold fix", "native-question-pending", 409);
    const target = phase === "review" ? null : fix == null ? recorded?.sessionId ?? null : fix.resumeBuildRun?.sessionId ?? null;
    if (fix != null && target == null) coldStartReason = "native-thread-unavailable";
    if (answer == null && target != null) {
      if (await runtimeSession.canResume("codex", target, { ...base, cwd, env })) resumeSessionId = target;
      else {
        if (fix == null) throw commandError("The recorded native thread is unavailable; a pending decision cannot be discarded", "native-resume-unavailable", 409);
        coldStartReason = "native-thread-unavailable";
      }
    }
    const runRecord = recorded ?? (managedRunId == null ? (await transitionRunStart(item, { brief: directBrief(phase, fix), execution: selected, now: new Date().toISOString() }, { trackingWorkspace: ctx.workspace })).record : { runId: managedRunId });
    const prepared = reviewing ? await prepareReview({ item, ctx, command, runId: runRecord.runId, source: reviewSource }) : null;
    const settlementContext = { runtime: "codex", projectsDir: null, transcriptBaseline: null, spendBaselineAvailable: false, reason: "runtime-spend-unavailable" };
    ctx.loopDrive?.recordSettlementContext?.(settlementContext);
    const dir = askRequests.loopAsksDir(nativeAsks.askEnvFor(ctx));
    if (answer != null) {
      const file = await askRequests.readAsk(dir, runRecord.runId);
      if (file?.delivery?.state === "acknowledged") {
        await nativeAsks.acknowledgeNativeAnswer({ item, runId: runRecord.runId, answer, turn: { sessionId: file.sessionId, turnId: file.delivery.turnId }, ctx });
        return { ref: item.ref, phase, command, outcome: "needs-input", failureReason: "ask-delivery-acknowledged", sessionId: file.sessionId, settlementContext };
      }
      await askRequests.beginNativeDelivery(dir, runRecord.runId, { sessionId: answer.sessionId, questionToken: answer.questionToken });
    }
    let cancel, result, beatTimer;
    let beats = Promise.resolve();
    const beat = () => { beats = beats.then(() => heartbeats.enqueueHeartbeat?.(item, runRecord.runId, new Date().toISOString())).catch(error => reportDegrade("native-driver-heartbeat", error)); };
    try {
      cancel = input.run == null ? null : await armStdinCancel(ctx.stdin ?? process.stdin, base.onPtyLive);
      const signal = cancel == null ? base.signal : base.signal == null ? cancel.signal : AbortSignal.any([base.signal, cancel.signal]);
      const launchCommand = (answer == null ? fix == null ? prepared?.text ?? command : composeFixInput(command, fix) : JSON.stringify({ token: answer.questionToken, question: answer.question, choices: answer.choices, answer: answer.text })) + (reviewGuidance ? `\n${reviewGuidance}` : "") + (role == null ? "" : `\nNative review role ${role}; this is an independent thread. Follow these role instructions and report findings:\n${roleInstructions}`);
      result = await runtimeSession.drive({ itemRef: item.ref, worktreeCwd: cwd, phase: sessionPhase, task: fix == null ? phase : "fix", procedure, arguments: autonomous && !reviewing ? [item.ref, "--autonomous"] : [item.ref], ...(role == null ? {} : { role }), command: launchCommand, ...(resumeSessionId == null ? { context } : {}) }, {
        ...base, env: { ...env, AOF_RUN_ID: runRecord.runId, AOF_RUN_ITEM_DIR: item.dir, ...(prepared?.env ?? {}), ...loopCodeReviewEnv(recorded, phase) },
        execution: selected, signal, ...(reviewing || resumeSessionId != null ? { resumeSessionId: resumeSessionId ?? undefined } : {}),
        deadlinePolicy,
        onProcessLive: child => {
          cancel?.onPtyLive(child); base.onProcessLive?.(child); beat();
          beatTimer = setInterval(beat, Math.max(1, Math.floor(loopBoundsFromConfig(ctx.workspace).heartbeatMs / 3)));
          child.once?.("close", () => { clearInterval(beatTimer); });
        },
        onIdentity: async sessionId => { await recordSessionId(item, { runId: runRecord.runId, sessionId, ...(coldStartReason === undefined ? {} : { coldStartReason }) }); await base.onIdentity?.(sessionId); },
        onQuestion: async question => { await nativeAsks.persistNativeQuestion({ item, runId: runRecord.runId, question, phase, ctx }); await base.onQuestion?.(question); },
        onActivity: async value => { await runs.recordRuntimeEvent?.(item, { runId: runRecord.runId, event: value }); await base.onActivity?.(value); },
        onUsage: async value => { await runs.recordRuntimeEvent?.(item, { runId: runRecord.runId, event: { ...value, kind: "usage" } }); await base.onUsage?.(value); },
        onTurnStarted: async turn => { await runs.recordRuntimeEvent?.(item, { runId: runRecord.runId, event: { ...turn, kind: "turn", resumed: resumeSessionId != null } }); if (answer != null) await nativeAsks.acknowledgeNativeAnswer({ item, runId: runRecord.runId, answer, turn, ctx }); await base.onTurnStarted?.(turn); },
      });
      if (signal?.aborted && result.failureReason === "abort") result = { ...result, outcome: "cancelled", failureReason: "cancelled" };
    } finally { clearInterval(beatTimer); await beats; cancel?.release(); }
    let pendingFile = await askRequests.readAsk(dir, runRecord.runId);
    if (result.outcome !== "done" && pendingFile == null) {
      const stored = (await readRuns(item)).find(run => run.runId === runRecord.runId);
      const pending = nativeAsks.standingAsk(stored);
      if (pending?.runtime === "codex") {
        // The run ledger is authoritative when interruption lands between its write
        // and the ask projection. Recover that projection before any terminal write.
        await nativeAsks.persistNativeQuestion({ item, runId: runRecord.runId, phase, ctx, question: { sessionId: pending.sessionId, token: pending.questionToken, text: pending.question, choices: pending.choices } });
        pendingFile = await askRequests.readAsk(dir, runRecord.runId);
      }
    }
    if (result.outcome !== "done" && pendingFile?.runtime === "codex" && pendingFile.state !== ASK_ANSWERED) result = { ...result, outcome: "needs-input", question: { token: pendingFile.questionToken, text: pendingFile.question, choices: pendingFile.choices, sessionId: pendingFile.sessionId } };
    if (managedRunId == null && result.outcome === "needs-input") {
      await askRequests.parkAsk(dir, runRecord.runId);
      await runs.parkRunAsk(item, runRecord.runId);
    }
    const review = prepared != null && result.outcome !== "needs-input" ? await settleReview({ item, ctx, runId: runRecord.runId, prepared, outcome: result.outcome }) : null;
    if (managedRunId == null && result.outcome !== "needs-input") await transitionRunComplete(item, { runId: runRecord.runId, outcome: result.outcome, failureReason: result.failureReason ?? null, now: new Date().toISOString() }, { trackingWorkspace: ctx.workspace, projectsDir: null, spendSettled: true });
    return { ref: item.ref, phase, command, ...result, ...(review == null ? {} : { review }), settlementContext };
  }

  function recordedSessionForFix({ phase, buildRun }) {
    if (phase !== "fix") return null;
    const sessionId = typeof buildRun?.sessionId === "string" ? buildRun.sessionId.trim() : "";
    if (sessionId.length === 0 || path.basename(sessionId) !== sessionId) return null;
    return sessionId;
  }

  async function transcriptExists({ sessionId, cwd, env }) {
    try {
      await access(path.join(claudeProjectsDir({ cwd, env }), `${sessionId}.jsonl`));
      return true;
    } catch {
      return false;
    }
  }

  // ADR-008's structural distinction. Only a fix may derive a target, and it is
  // derived from the PARTICULAR completed build run rather than a caller option or
  // the latest item run. Missing, pruned, and other-node sessions resolve cold.
  async function resolvePhaseResumeTarget({
    phase,
    buildRun,
    cwd = process.cwd(),
    env = process.env,
    isResumable = transcriptExists,
  } = {}) {
    const sessionId = recordedSessionForFix({ phase, buildRun });
    if (sessionId == null) return null;
    try {
      return await isResumable({ sessionId, cwd, env, buildRun }) ? sessionId : null;
    } catch {
      return null;
    }
  }

  // A RETRY OF A TIMED-OUT CONTINUE RESUMES THE SESSION THE DEADLINE CUT (2026-11-12). Measured on
  // loop 07: two story builds were killed at their one-hour bound mid-work, and each retry opened a
  // cold session that spent its first half hour re-reading what the killed one already knew. A
  // deadline is not a verdict on the session's context, so the retry carries it on: the target is
  // the PARTICULAR prior attempt this run retries (`retryOf`), only when that attempt failed
  // `timeout`, and only when its transcript is still in this tree — anything else resolves cold,
  // exactly as ADR-008's fix target does.
  async function resolveTimeoutResumeTarget({
    phase,
    item,
    recorded,
    cwd = process.cwd(),
    env = process.env,
    isResumable = transcriptExists,
  } = {}) {
    if (phase !== "build" || recorded?.retryOf == null) return null;
    try {
      const prior = (await readRuns(item)).find((run) => run.runId === recorded.retryOf);
      if (prior?.failureReason !== "timeout") return null;
      const sessionId = typeof prior.sessionId === "string" ? prior.sessionId.trim() : "";
      if (sessionId.length === 0 || path.basename(sessionId) !== sessionId) return null;
      return await isResumable({ sessionId, cwd, env, buildRun: prior }) ? sessionId : null;
    } catch (error) {
      reportDegrade("drive-timeout-resume", error);
      return null;
    }
  }

  // The turn typed into a session resumed after its deadline: the phase command, and why it is back.
  function composeTimeoutResumeInput(command) {
    return `${command}\n\n## RESUMED AFTER THE ATTEMPT DEADLINE\nThe previous attempt of this phase was stopped by its time limit while you were working. This conversation is intact: continue from where you stopped. Check the working tree for what is already done and do not redo it.`;
  }

  function printable(value) {
    if (typeof value === "string") return value;
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }

  // A warm fix receives the delta only. The run method adds the compiled phase
  // brief separately when (and only when) the launch has degraded cold.
  function composeFixInput(command, { findings = [], changeUnderReview = "" } = {}) {
    const findingText = Array.isArray(findings) && findings.length > 0
      ? findings.map((finding) => printable(finding)).join("\n\n")
      : "No structured findings were supplied.";
    const changeText = typeof changeUnderReview === "string" ? changeUnderReview.trim() : "";
    return `${command}\n\n## REVIEW FINDINGS\n${findingText}${changeText.length > 0 ? `\n\n## CHANGE UNDER REVIEW\n${changeText}` : ""}`;
  }

  // 129/07 (ADR-001 §5), 155 — the phase's role mode, composed from the session chain in
  // `@aof/contracts/agent-mode` (the loop's own key, then the workspace key, then the one built-in
  // default): `solo` → `--solo`, `orchestrated` → `--orchestrated`. Every refine and build the
  // loop drives therefore carries a flag, so its narration shows the mode it ran in; only `null`
  // — a phase that resolves no mode, `verify` — composes none. The drive reads no config key for
  // the mode and spells no default of its own.
  const PHASE_MODE_FLAGS = Object.freeze({ solo: "--solo", orchestrated: "--orchestrated" });

  // 143/01 (ADR-002 §5) — a whole-item refine appends `--all` AFTER the mode flag: the prompt
  // is the cascade `aof:refine --all` already performs. Absent, the command is byte-identical.
  // 147/02 — a REPAIR types `/aof:repair <ref> <hand-over file>`: the file's path is the session's
  // second argument, before any flag. Absent, the command is byte-identical to the other phases'.
  // 229/04 — an ASSESS that decides after a spike types `--decide <spike>` last. Absent, byte-identical.
  function phaseCommand(phase, ref, mode = null, { all = false, autonomous = false, halt = null, decide = null } = {}) {
    const flag = Object.prototype.hasOwnProperty.call(PHASE_MODE_FLAGS, mode) ? ` ${PHASE_MODE_FLAGS[mode]}` : "";
    const handOver = typeof halt === "string" && halt.length > 0 ? ` ${halt}` : "";
    const decision = typeof decide === "string" && decide.length > 0 ? ` --decide ${decide}` : "";
    return `/aof:${phase} ${ref}${handOver}${flag}${all === true ? " --all" : ""}${autonomous === true ? " --autonomous" : ""}${decision}`;
  }

  // 147/02 — `--halt <file>` is the repair session's HAND-OVER across the process boundary: the JSON
  // document the launch wrote under the aof home (`loop-repairs/<runId>.json`). Every way it fails to
  // yield a JSON object — missing, a directory, malformed, a non-object — is the ONE code
  // `drive-repair-halt-unreadable`, refused before any run is minted and before any spawn, exactly as
  // `--fix` is. The driver reads it only to refuse early; the SESSION reads it by the path it is typed.
  async function readHaltFile(file) {
    let parsed;
    try {
      parsed = JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      throw commandError(
        `The hand-over file "${file}" could not be read as a JSON object: ${error?.message ?? String(error)}`,
        "drive-repair-halt-unreadable",
        400,
      );
    }
    if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
      const kind = Array.isArray(parsed) ? "an array" : parsed === null ? "null" : `a ${typeof parsed}`;
      throw commandError(
        `The hand-over file "${file}" must hold a JSON object (the halt's hand-over), not ${kind}.`,
        "drive-repair-halt-unreadable",
        400,
      );
    }
    return parsed;
  }

  // 129/02 (ADR-005 §2-§3; ruling 2026-09-13) — `--fix <file>` is the fix transport ACROSS THE
  // PROCESS BOUNDARY: a JSON file in `fixTransport`'s shape (`LOOP_FIX_TRANSPORT_KEYS`), written
  // by the loop under the aof home, read here where `ctx.loopDrive.fix` is read. EVERY way it
  // fails to yield a JSON object — missing, a directory, malformed, a non-object, empty — is the
  // ONE code `drive-fix-unreadable`, and it is refused before any run is minted and before any
  // spawn, so a bad file never leaks a `running` record and never starts a session.
  async function readFixFile(file) {
    let parsed;
    try {
      parsed = JSON.parse(await readFile(file, "utf8"));
    } catch (error) {
      throw commandError(
        `The fix file "${file}" could not be read as a JSON object: ${error?.message ?? String(error)}`,
        "drive-fix-unreadable",
        400,
      );
    }
    if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
      const kind = Array.isArray(parsed) ? "an array" : parsed === null ? "null" : `a ${typeof parsed}`;
      throw commandError(
        `The fix file "${file}" must hold a JSON object (the fix transport), not ${kind}.`,
        "drive-fix-unreadable",
        400,
      );
    }
    return parsed;
  }

  // 131/03 (ADR-003 §7; ADR-001 §1, §6) — `--answer <file>` RESUMES A RUN'S OWN SESSION WITH THE
  // OPERATOR'S ANSWER TYPED. The file is an ask record (`src/loop/ask-request.mjs`), read through its
  // own rules: every way it fails to be an `answered` ask with a non-empty answer is the ONE code
  // `drive-answer-unreadable`, and it is refused before any mint, compile or spawn, as `--fix` is.
  const { waiting: _waiting, parked: _parked, answered: ASK_ANSWERED } = ASK_STATES;

  function answerUnreadable(message) {
    return commandError(message, "drive-answer-unreadable", 400);
  }

  async function readAnswerFile(file) {
    let record;
    try {
      record = await readAsk(path.dirname(file), path.basename(file, ".json"));
    } catch (error) {
      throw answerUnreadable(`The answer file "${file}" could not be read: ${error?.message ?? String(error)}`);
    }
    if (record == null) throw answerUnreadable(`The answer file "${file}" is not an ask record.`);
    return { runId: record.runId, sessionId: record.sessionId, text: record.answer, state: record.state, ...(record.runtime === "codex" ? { runtime: record.runtime, questionToken: record.questionToken, question: record.question, choices: record.choices } : {}) };
  }

  // The answer is this run's own, or it is refused `drive-answer-not-own` (409): a run resumes only
  // its own conversation (`70/FF-7007`, extended). A lent run must exist, the answer must name it, and
  // its RECORD must be `running` with the answer's session on it. An ask still `waiting` or `parked`,
  // or a blank answer, is unreadable: there is nothing to type.
  async function admitAnswer(answer, { lentRunId, item }) {
    if (answer.state !== ASK_ANSWERED || typeof answer.text !== "string" || answer.text.length === 0) {
      throw answerUnreadable(`The answer for run ${answer.runId ?? "?"} is not an answered ask with a non-empty answer.`);
    }
    const notOwn = (why) => commandError(`The answer is not this run's own: ${why}.`, "drive-answer-not-own", 409);
    if (lentRunId == null) throw notOwn("no run is lent to this drive");
    if (answer.runId !== lentRunId) throw notOwn(`it answers run ${answer.runId ?? "none"}, and run ${lentRunId} is lent`);
    const record = (await readRuns(item)).find((run) => run.runId === lentRunId);
    if (record == null) throw notOwn(`run ${lentRunId} has no record on ${item.ref}`);
    if (record.state !== "running") throw notOwn(`run ${lentRunId} is ${record.state}, and only a running run waits on an answer`);
    if (typeof record.sessionId !== "string" || record.sessionId.length === 0 || record.sessionId !== answer.sessionId) {
      throw notOwn(`its session ${answer.sessionId ?? "none"} is not run ${lentRunId}'s session ${record.sessionId ?? "none"}`);
    }
    return answer;
  }

  // 129/02 (ADR-005 §2 and §4; rulings 2026-09-13) — under `--run` the child's STDIN is the
  // parent's cancel channel: Windows delivers no POSIX signal to a child, so the loop spawns the
  // drive with a piped stdin and ENDS it to say stop. The `end` listener is attached before the
  // session is started and the stream is resumed (a `Readable` only emits `end` once it is read,
  // so an already-ended `/dev/null` stdin's `end` is OBSERVED rather than missed), and the cancel is
  // GATED on liveness: an `end` seen before the driver's `onPtyLive` fired is recorded and
  // ignored, one seen after it aborts the signal handed to the driver — the SAME graceful bracket
  // every other stop takes (stop-requested → tree terminate → pty-released → exit confirmed).
  // Once the session settles the stream is paused so the child process can exit. The seam is
  // `ctx.stdin ?? process.stdin`; without `--run` stdin is never touched.
  //
  // "OBSERVED" IS MADE TRUE, NOT HOPED FOR: a stream ended before this point emits its `end` on
  // a later turn of the loop (`nextTick` for a `Readable`, the poll phase for a NUL handle),
  // while a resolved-promise chain into the spawn is microtasks only — so without a yield, an
  // injected spawn goes live BEFORE the pending `end` lands and reads it as a cancel (measured
  // with the driver's PTY double, 2026-09-13). One `setImmediate` after the resume lets an
  // ALREADY-ENDED stream's `end` arrive on the pre-liveness side, where the ruling ignores it.
  // That is a latency guarantee for the already-ended case, not a structural one: a PIPE the
  // parent ends during the startup window (fix read → brief → trust → ConPTY spawn, 150 ms–1.2 s
  // measured) still lands pre-liveness and is dropped — the case story 04's contract takes
  // (129 VERIFICATION `F-15`: arm only on a pipe, and on a pipe every `end` is the cancel).
  async function armStdinCancel(stream, onPtyLive) {
    const controller = new AbortController();
    let live = false;
    stream.on("end", () => {
      if (live) controller.abort();
    });
    stream.resume();
    await new Promise((resolve) => setImmediate(resolve));
    return {
      signal: controller.signal,
      // Composed with any caller-supplied `onPtyLive` (the loop's kill registry): both are called.
      onPtyLive: (...args) => {
        live = true;
        onPtyLive?.(...args);
      },
      release: () => stream.pause(),
    };
  }

  function createPhaseDriverCommand(phase) {
    if (!PHASES.includes(phase)) {
      throw new TypeError(`Unsupported phase driver "${phase}".`);
    }

    return {
      id: `work:drive-${phase}`,
      input: {
        type: "object",
        properties: {
          ref: { type: "string" },
          dryRun: { type: "boolean" },
          // 129/02 (ADR-005 §2) — the lent run id and the fix file, across the process boundary.
          run: { type: "string" },
          fix: { type: "string" },
          // 131/03 (ADR-003 §7) — the answer to a run's standing ask: the path of its ask file.
          answer: { type: "string" },
          // 141 — the effort this one drive's session thinks at, over the phase's configured one.
          thinking: { type: "string" },
          // 143/01 — the whole-item refine: break down and author every contract in this one session.
          all: { type: "boolean" },
          autonomous: { type: "boolean" },
          // 143/03 — the model this one drive's session runs on, over the phase's configured one.
          model: { type: "string" },
          runtime: { type: "string" },
          // 147/02 — the repair session's hand-over file; repair only.
          halt: { type: "string" },
          // 222/01 — the code-review drive's pass context: the build run, change baseline and prior Blockers.
          review: { type: "string" },
          // 2026-12-21 — the operator's own security review: the lens, and the commit the change runs from
          // when the story has no recorded build to name it.
          lens: { type: "string" },
          since: { type: "string" },
          // 229/04 — the spike an assess session decides after (Go or No-go for the item it assesses).
          decide: { type: "string" },
        },
        required: ["ref"],
        additionalProperties: false,
      },

      async run(input, ctx) {
        // 229/06 (ADR-007 §1) — a config key that still names the old phase is refused before any session starts.
        assertNoRenamedConfigKeys(ctx?.workspace?.config);
        const ref = typeof input.ref === "string" ? input.ref.trim() : "";
        if (ref === "") {
          throw commandError(
            "A ref is required. Usage: aof work drive <phase> <ref>.",
            "ref-required",
            400,
          );
        }

        // 141 — an unknown level is refused at the door, before the item is read or a run minted.
        // `--thinking` wins over `ctx.loopDrive.thinking` (the in-process loop's lend), as `--fix`
        // wins over `ctx.loopDrive.fix`; `thinking: ""` is absent.
        const thinkingGiven = typeof input.thinking === "string" && input.thinking.length > 0
          ? input.thinking
          : typeof ctx.loopDrive?.thinking === "string" && ctx.loopDrive.thinking.length > 0
            ? ctx.loopDrive.thinking
            : null;
        const autonomous = input.autonomous === true || ctx.loopDrive?.autonomous === true;
        const reviewGiven = typeof input.review === "string" && input.review.length > 0 ? input.review : null;
        if (reviewGiven != null && phase !== "review") {
          throw commandError(`--review is the code-review drive's pass context; \`aof work drive ${phase}\` does not take it.`, "drive-review-only", 400);
        }
        const lensGiven = typeof input.lens === "string" && input.lens.length > 0 ? input.lens : null;
        const sinceGiven = typeof input.since === "string" && input.since.length > 0 ? input.since : null;
        if ((lensGiven != null || sinceGiven != null) && phase !== "review") {
          throw commandError(`--lens and --since choose what a review judges; \`aof work drive ${phase}\` does not take them.`, "drive-review-only", 400);
        }
        if (lensGiven != null && ![CODE_LENS, SECURITY_LENS].includes(lensGiven)) {
          throw commandError(`--lens ${lensGiven} is not a review lens: use ${CODE_LENS} or ${SECURITY_LENS}.`, "drive-review-lens-unknown", 400);
        }
        const inferRuntime = () => execution.resolvePhaseRuntimes(ctx.workspace.config, input.runtime, { choices: { [sessionPhaseOf(phase)]: { model: input.model ?? ctx.loopDrive?.model } }, allowUnproven: true })[sessionPhaseOf(phase)].runtime;
        const inferredRuntime = input.run != null || ctx.loopDrive?.runId != null ? null : ctx.loopDrive?.execution?.runtime ?? inferRuntime();
        const nativeHint = inferredRuntime === "codex" || input.run != null || ctx.loopDrive?.runId != null;
        const thinking = thinkingGiven == null ? undefined : nativeHint ? thinkingGiven : normalizeEffort(thinkingGiven);
        if (thinking === null) {
          throw commandError(thinkingUnknownLevelMessage(thinkingGiven), THINKING_UNKNOWN_LEVEL, 400);
        }

        // 143/01 (ADR-002 §5) — `--all` wins over the loop's lend, as `--thinking` does. It is
        // a REFINE cascade, so any other phase refuses it at the door, before any read or mint.
        const all = input.all === true || ctx.loopDrive?.all === true;
        if (all && phase !== "refine") {
          throw commandError(`--all is a refine cascade; \`aof work drive ${phase}\` does not take it. Use \`aof work drive refine <ref> --all\`.`, "drive-all-refine-only", 400);
        }

        // 147/02 — `--halt <file>` is the repair session's hand-over, and only a repair takes it: any
        // other phase refuses it at the door, before any read or mint, as `--all` is refused.
        const haltGiven = typeof input.halt === "string" && input.halt.length > 0 ? input.halt : null;
        if (haltGiven != null && phase !== "repair") {
          throw commandError(`--halt is the repair session's hand-over; \`aof work drive ${phase}\` does not take it. Use \`aof work drive repair <ref> --run <id> --halt <file>\`.`, "drive-halt-repair-only", 400);
        }

        const item = await resolveItemExact(ctx, ref);
        if (!item) {
          throw commandError(`No item resolves to ref "${ref}".`, "ref-not-found", 404);
        }
        requireLocalCheckout(item, ref);
        const reviewing = phase === "review";
        const managed = input.run ?? ctx.loopDrive?.runId ?? null;
        const history = managed == null ? [] : await readRuns(item);
        const recorded = history.find(run => run.runId === managed);
        const deadlinePolicy = runDeadlinePolicy(ctx.agentSessionDriverOptions?.deadlinePolicy ?? loopBoundsFromConfig(ctx.workspace), recorded, history);
        if (!input.dryRun && attemptDeadlines(deadlinePolicy).hardMs === 0) {
          return { ref: item.ref, phase, outcome: "failed", failureReason: "timeout", sessionId: recorded.sessionId ?? null };
        }
        if (phase === "build" && !input.dryRun) await checkDecisions?.(ctx, item, { choice: recorded?.brief?.loop?.decisionReview });
        // A decision-review run is launched only by its coordinator, through the review route.
        // Any other phase would start a second session under the reserved run ID.
        if ((recorded?.brief?.loop?.phase ?? recorded?.brief?.phase) === "decision-review") {
          if (!reviewing) throw commandError("Only the decision coordinator may launch run " + managed + ".", "decision-review-input", 409);
          const { driveDecisionReview } = await import("../decision-review/driver.mjs");
          return driveDecisionReview({ item, recorded, ctx, dryRun: input.dryRun, decisionInputs,
            prepareClaudeReview: ctx.agentSessionDriverOptions?.trustWorktree ?? prepareClaudeReview(ctx.workspace),
            snapshots, runs, runtimeSession, execution, sessionDriver, deadlinePolicy });
        }
        // 222/01 — a code review judges one story's or one task's change; a milestone, span, uat,
        // spike or chore is refused here, before any run is minted or any session spawned.
        if (reviewing && !REVIEWABLE_TYPES.includes(item.type)) {
          throw commandError(`${item.ref} is a ${item.type ?? "work item"}; code review takes a story or a task. Review each story by its own ref.`, "drive-review-scope", 400);
        }
        let reviewSource = reviewing ? (reviewGiven != null ? await readReviewFile(reviewGiven) : ctx.loopDrive?.review ?? null) : null;

        // 222/01 — the review's runtime is its OWN choice's: a Codex build may be reviewed on Claude,
        // and a Claude build on Codex, on the model the review selected.
        const reviewPlan = reviewing ? await resolveReviewPlan({ ...input, lens: lensGiven ?? reviewSource?.lens, model: input.model ?? ctx.loopDrive?.model, thinking: thinkingGiven ?? undefined }, ctx, recorded) : null;
        if (reviewing && item.type === "story" && snapshots.reviewCapture) {
          const history = (await readRuns(item)).filter(run => run.runId !== managed);
          // Only the security lens takes `--since` over a recorded build: acceptance binds a code review to the build's own change.
          reviewSource = await snapshots.reviewCapture.recover(item, history, reviewSource, { explicit: reviewGiven != null, since: sinceGiven != null && lensGiven === SECURITY_LENS });
          if (reviewSource?.sealed) {
            const { change } = await reviewKit();
            reviewSource.capturedChange = await change.captureReviewChange(ctx.workspace.projectRoot, reviewSource.changeBaseline, reviewSource.sealed);
            if (!reviewSource.capturedChange) throw commandError("Cannot read the recorded change. Capture a new build on the owning checkout.", "review-capture-unavailable", 409);
          }
        }
        // The lens joins after the recorded build is recovered: a lens is not a hand-off to check against it.
        if (lensGiven != null) reviewSource = { ...(reviewSource ?? {}), lens: lensGiven };
        // `--since <commit>` names where the change starts when no recorded build can: none is recorded, or the
        // recorded one kept no change or a stale one (chore 249).
        if (sinceGiven != null) {
          if (reviewSource?.sealed) {
            throw commandError(`${item.ref}'s recorded build already names the change it made; drop --since to review that change.`, "drive-review-since-recorded", 409);
          }
          const commit = await promisify(execFile)("git", ["rev-parse", "--verify", `${sinceGiven}^{commit}`], { cwd: ctx.workspace.projectRoot, windowsHide: true })
            .then(({ stdout }) => stdout.trim(), () => null);
          if (commit == null) throw commandError(`--since ${sinceGiven} names no commit in ${ctx.workspace.projectRoot}.`, "drive-review-since-unknown", 400);
          const { change } = await reviewKit();
          const capturedChange = await change.captureReviewChange(ctx.workspace.projectRoot, commit);
          if (!capturedChange) throw commandError(`The change since ${sinceGiven} cannot be read in ${ctx.workspace.projectRoot}.`, "review-capture-unavailable", 409);
          // A clean verdict over no change would be evidence of nothing.
          if (capturedChange.files === "") throw commandError(`Nothing has changed since ${sinceGiven}; name the commit ${item.ref} was started from.`, "drive-review-since-empty", 400);
          reviewSource = { ...(reviewSource ?? {}), changeBaseline: commit, capturedChange };
        }
        const runtime = reviewing ? phaseChoiceOf(reviewPlan, "review")?.runtime ?? "claude"
          : recorded == null ? ctx.loopDrive?.execution?.runtime ?? input.runtime ?? inferredRuntime ?? inferRuntime() : recorded.execution?.runtime ?? "claude";
        if (runtime === "codex" && managed != null && recorded == null) throw commandError("The native lent run has no durable record", "drive-run-not-found", 409);
        if (!reviewing && !["claude", "codex"].includes(input.runtime ?? runtime)) throw commandError("Unsupported runtime", "unsupported-runtime", 400);
        if (!reviewing && recorded != null && input.runtime != null && input.runtime !== runtime) throw commandError("The requested runtime differs from this run", "execution-resume-conflict", 409);
        if (input.decide != null && phase !== "assess") {
          throw commandError(`--decide is the assess session's decision after a spike; \`aof work drive ${phase}\` does not take it.`, "drive-decide-assess-only", 400);
        }
        if (runtime === "codex") return driveNative(phase, item, input, ctx, recorded, autonomous, { reviewPlan, reviewSource, deadlinePolicy });
        if (thinkingGiven != null && normalizeEffort(thinkingGiven) == null) throw commandError(thinkingUnknownLevelMessage(thinkingGiven), THINKING_UNKNOWN_LEVEL, 400);

        // 229/04 — `--decide <spike>`: the assess session that settles a range's decision after a spike.
        const decideGiven = typeof input.decide === "string" && input.decide.length > 0 ? input.decide : typeof ctx.loopDrive?.decide === "string" ? ctx.loopDrive.decide : null;
        if (decideGiven != null && phase !== "assess") {
          throw commandError(`--decide is the assess session's decision after a spike; \`aof work drive ${phase}\` does not take it.`, "drive-decide-assess-only", 400);
        }
        const command = phaseCommand(phase, item.ref, sessionAgentMode(ctx.workspace, phase), { all, autonomous: autonomous && !reviewing, halt: haltGiven, decide: decideGiven }) + await phaseInstruction(phase, item, ctx, recorded, input.dryRun);
        // milestone 70 / story 01 (ADR-005), story 141 — the SESSION model and effort, resolved per
        // phase from `work.agents.session` (distinct from the render-time role maps
        // `work.agents.models` / `work.agents.effort`; see src/session-model.mjs), with `--thinking`
        // over the configured effort and `high` under both. The dry run says what it would launch at.
        // 143/03 (ADR-004 §4) — the model resolves in the same order the effort does: this drive's own
        // `--model`, then the loop's lend (`ctx.loopDrive.model`), then config, then none. A drive is one
        // phase, so its `--model` takes no phase prefix. `model: ""` is absent.
        const modelGiven = typeof input.model === "string" && input.model.length > 0
          ? input.model
          : typeof ctx.loopDrive?.model === "string" && ctx.loopDrive.model.length > 0
            ? ctx.loopDrive.model
            : null;
        const choice = modelGiven == null ? undefined : { model: modelGiven, modelFlag: "--model" };
        const explicitChoice = { ...(input.model == null ? {} : { model: input.model }), ...(input.thinking == null ? {} : { effort: normalizeEffort(input.thinking) }) };
        const selectedExecution = reviewing ? reviewPlan : recorded?.execution != null
          ? execution.resolveExecutionResume(recorded, { runtime: input.runtime, choices: { [sessionPhaseOf(phase)]: explicitChoice } })
          : ctx.loopDrive?.execution ?? (input.runtime !== undefined || ctx.workspace?.config?.work?.agents?.runtimes?.claude != null || loopPhaseRuntimesSettingFromConfig(ctx.workspace).value != null
            ? execution.resolveExecution(ctx.workspace.config, { runtime: input.runtime ?? "claude", choices: { [sessionPhaseOf(phase)]: explicitChoice } })
            : null);
        const pinnedChoice = reviewing ? phaseChoiceOf(selectedExecution, "review") : selectedExecution?.phases[sessionPhaseOf(phase)];
        const session = pinnedChoice == null ? resolveSessionLaunch(ctx.workspace?.config, sessionPhaseOf(phase), { thinking, choice }) : { ...pinnedChoice, model: pinnedChoice.model ?? undefined };
        const effort = { level: session.effort, source: session.effortSource };
        // 221/ADR-002 — the native advisor, judged BEFORE the dry run and any effect: an autonomous refine
        // or build is judged on the ORIGINAL phase (a fix round launches as `build`'s own session), and
        // a pair Claude Code would drop is refused here, never launched as if it were attached.
        const advisor = execution.nativeAdvisorFor(ctx.workspace.config, { phase, autonomous, model: session.model });
        if (input.dryRun === true) {
          const model = session.model === undefined ? null : { id: session.model, source: session.modelSource };
          return { ref: item.ref, phase, command, effort, model, ...(advisor == null ? {} : { advisor }) };
        }

        // 129/02 (ADR-005 §2) — the two flags that carry a loop drive across the process
        // boundary. `--run` LENDS the run id exactly as `ctx.loopDrive.runId` does (and wins
        // over it — the explicit door); `run: ""` is absent, the same `length > 0` guard.
        // `--fix` is read here, BEFORE the mint below, so its refusal precedes every effect.
        const lentRunId = typeof input.run === "string" && input.run.length > 0 ? input.run : null;
        // 147/02 — A REPAIR CANNOT ACT WITHOUT ITS HAND-OVER: no file is `drive-repair-halt-required`,
        // a file that is not a JSON object is `drive-repair-halt-unreadable`, both before any effect.
        if (phase === "repair") {
          if (haltGiven == null) {
            throw commandError("A repair drive needs the halt's hand-over file. Usage: aof work drive repair <ref> --run <id> --halt <file>.", "drive-repair-halt-required", 400);
          }
          await readHaltFile(haltGiven);
        }
        // 131/03 — THE ANSWER IS JUDGED FIRST: after the dry run, before the fix file, the mint, the
        // compile and the stdin bracket. `--answer` wins over `ctx.loopDrive.answer`, as `--fix` wins
        // over `ctx.loopDrive.fix`; `answer: ""` is absent.
        const answerFromFile = typeof input.answer === "string" && input.answer.length > 0
          ? await readAnswerFile(input.answer)
          : null;
        const loopAnswer = ctx.loopDrive?.answer == null ? null : { ...ctx.loopDrive.answer, state: ASK_ANSWERED };
        const answer = answerFromFile ?? loopAnswer;
        if (answer != null) {
          await admitAnswer(answer, {
            lentRunId: lentRunId ?? (typeof ctx.loopDrive?.runId === "string" && ctx.loopDrive.runId.length > 0 ? ctx.loopDrive.runId : null),
            item,
          });
        }
        const fixFromFile = typeof input.fix === "string" && input.fix.length > 0
          ? await readFixFile(input.fix)
          : null;

        // 70/00 (story phase-brief, ADR-001/002) — the local drive command is one of the
        // driver's two production callers, so it compiles the phase brief (from the item's
        // already-authored documents) and hands it to the driver BY VALUE on the `brief`
        // bag's additive `context` key. Best-effort: a compile fault degrades and the session
        // still runs without a brief (absence stays benign, ADR-001) — never a failed spawn.
        // A story lives under `<milestone>/stories/<story>`, so its milestone docs (SPEC.md,
        // ARCHITECTURE.md) sit TWO directories above the story dir.
        let phaseContext = undefined;
        try {
          phaseContext = await compileBriefForItem({
            itemRef: item.ref,
            phase,
            itemType: item.type,
            itemDir: item.dir,
            milestoneDir: item.type === "story" ? path.dirname(path.dirname(item.dir)) : item.dir,
          });
        } catch (error) {
          reportDegrade("drive", error);
        }

        // 68/01 (story attribution-at-spawn, ADR-005 §1) — the local drive command is one
        // of the driver's two production callers, so it mints a run record and PERSISTS
        // the captured session id onto it (the attribution join key), plus the OTel spawn
        // attribution (ADR-005 §2). A mint fault (e.g. a non-terminal run already in
        // flight) degrades and the session still runs — the id simply goes unrecorded.
        // A loop drive has already minted the run carrying its loop declaration. It
        // lends that run id to this command so session attribution and spend settle on
        // the SAME record; a bare CLI drive still owns and settles the run it mints.
        // A child drive receives the lend as `--run` (129/ADR-005 §2), read first.
        const managedRunId = lentRunId
          ?? (typeof ctx.loopDrive?.runId === "string" && ctx.loopDrive.runId.length > 0
            ? ctx.loopDrive.runId
            : null);
        const ownsRun = managedRunId == null;
        const runRecord = managedRunId == null
          ? await transitionRunStart(item, { brief: directBrief(phase, fixFromFile ?? ctx.loopDrive?.fix), now: new Date().toISOString(), ...(selectedExecution == null ? {} : { execution: selectedExecution }) }, { trackingWorkspace: ctx.workspace })
            .then(({ record }) => record)
            .catch((error) => {
              // 222/01 — a review's verdict is bound to its run, so a review without one does not start.
              if (reviewing) throw error;
              reportDegrade("drive", error);
              return null;
            })
          : { runId: managedRunId };

        // A caller cannot opt a phase into resuming by smuggling the driver's old
        // terminal-reattach option through this command. ADR-008 derives the target
        // from the lane and the specific build run being fixed.
        const { resumeSessionId: _suppliedResumeTarget, ...baseOptions } = ctx.agentSessionDriverOptions ?? {};
        // `fix` is a semantic sub-path of CONTINUE, never an ambient option. A caller
        // can supply arbitrarily rich fix/resume data to refine or verify and it is
        // ignored exactly like a raw resumeSessionId. The `--fix` file wins over
        // `ctx.loopDrive.fix` when both are present (129/02 ruling), and is honoured
        // with an owned run too — the fix is read independently of who owns the run.
        // 131/03 — an ANSWER resumes the ask's own session with the answer typed, and nothing else: no
        // fix is composed beside it (the fix rode the session's first turn), the build run's resume
        // target is not consulted, and the brief carries no context (a resumed session holds its tree).
        const fixSource = answer == null ? fixFromFile ?? ctx.loopDrive?.fix ?? null : null;
        const fix = phase === "build" && fixSource?.buildRun ? fixSource : null;
        const launchPhase = fix == null ? phase : "fix";
        const timeoutResumeId = answer == null && fix == null
          ? await resolveTimeoutResumeTarget({
            phase,
            item,
            recorded,
            cwd: ctx.workspace.projectRoot,
            env: baseOptions.env ?? process.env,
            ...(typeof baseOptions.resumeSessionAvailable === "function"
              ? { isResumable: baseOptions.resumeSessionAvailable }
              : {}),
          })
          : null;
        const resumeSessionId = answer != null
          ? answer.sessionId
          : timeoutResumeId != null
          ? timeoutResumeId
          : fix?.resumeBuildRun == null
          ? null
          : await resolvePhaseResumeTarget({
            phase: launchPhase,
            buildRun: fix.resumeBuildRun,
            cwd: ctx.workspace.projectRoot,
            env: baseOptions.env ?? process.env,
            ...(typeof baseOptions.resumeSessionAvailable === "function"
              ? { isResumable: baseOptions.resumeSessionAvailable }
              : {}),
          });
        // 222/01 — a review is always a fresh session: it is handed the pass, never a prior conversation.
        const prepared = reviewing && answer == null ? await prepareReview({ item, ctx, command, runId: runRecord.runId, source: reviewSource }) : null;
        const launchCommand = answer != null
          ? answer.text
          : prepared != null
          ? prepared.text
          : timeoutResumeId != null
          ? composeTimeoutResumeInput(command)
          : fix == null
          ? command
          : composeFixInput(command, {
            findings: fix.findings,
            changeUnderReview: fix.changeUnderReview,
          });
        // 162/ADR-001 §5 — a loop's drive (a lent run) streams its session through this node's
        // own daemon; a drive that owns its run is no loop's, and binds nothing.
        const loopStream = await openLoopStream(item, managedRunId, ctx.workspace);
        const driverOptions = {
          ...baseOptions,
          ...withLoopStream(baseOptions, loopStream),
          // F27 (local drive path) — the directive command must not be typed into
          // claude's PTY at t=0: it races claude's startup, the keystrokes are lost, and
          // claude sits idle at an empty prompt — no transcript, no sessionId, no spend.
          // The mesh-launcher wires this same delay for the worker path; the local drive
          // command was the one caller that never did, so a local `aof work drive`/`loop`
          // could never actually start a session. Allow an injected override, else the
          // production constant — matching mesh-launcher.mjs:1272/1443.
          commandDelayMs: baseOptions.commandDelayMs ?? INTERACTIVE_COMMAND_READY_DELAY_MS,
          // F24 (local drive path) — claude shows a one-time "Do you trust the files in
          // this folder?" dialog the FIRST time it runs in a directory, and that dialog
          // fires BEFORE it reads the system prompt — so a fresh worktree HANGS the run
          // forever with no session, no transcript. claude-trust.mjs exists precisely so
          // BOTH spawn paths (the mesh worker AND the local terminal) pre-write the trust
          // fact. The local drive was the caller that never wired it. Best-effort by
          // design (a fault leaves claude's dialog up, which stops the lane by name, 215).
          trustWorktree: baseOptions.trustWorktree ?? laneTrust(ctx.workspace),
          // The session resolved above: `--model` only when routed, `--effort` always (story 141).
          session: { ...(session.model == null ? {} : { model: session.model }), effort: session.effort },
          ...(advisor == null ? {} : { advisor }),
          // The spawn env's OTel resource attributes (68/ADR-005 §2). `phase` is read
          // from the loop's declaration (ADR-002) — a bare local drive declares none, so
          // no phase attribute is fabricated here.
          attribution: buildRunAttribution(item, {
            runId: runRecord ? runRecord.runId : undefined,
            machineId: os.hostname(),
            worktreeId: path.basename(ctx.workspace.projectRoot),
          }),
          ...(runRecord == null ? {} : { heartbeat: { itemDir: item.dir, runId: runRecord.runId } }),
          deadlinePolicy,
          ...(runRecord == null ? {} : {
            readHeartbeatAt: baseOptions.readHeartbeatAt ?? (() => readConsumedHeartbeatAt(item, runRecord.runId)),
          }),
          // F-04 (blocker) — the attribution write must never be left racing the settle.
          // The shape that guarantees it now has ONE home (run-session-capture.mjs, F-09);
          // it was a hand-copy of the sibling caller's until then, which is how the drive
          // command came to be written without it in the first place.
          onSessionIdCaptured: captureSessionIdOnRecord({
            item,
            runId: runRecord?.runId,
            source: "drive",
            onCaptured: baseOptions.onSessionIdCaptured,
          }),
          ...(resumeSessionId == null ? {} : { resumeSessionId }),
          // 222/01 — the review session learns its report file from its environment too.
          // 222/02 — and a loop-built build learns that the loop's code review moves its status.
          ...(prepared == null && Object.keys(loopCodeReviewEnv(recorded, phase)).length === 0 ? {} : { env: { ...(baseOptions.env ?? process.env), ...(prepared?.env ?? {}), ...loopCodeReviewEnv(recorded, phase) } }),
        };

        // The settle seam consumes Claude's transcript DIRECTORY, not the worktree
        // itself. For a warm run, snapshot the existing conversation before launch so
        // only bytes appended by this attempt are charged to the new run record.
        const projectsDir = claudeProjectsDir({
          cwd: ctx.workspace.projectRoot,
          env: baseOptions.env ?? process.env,
        });
        const transcriptBaseline = resumeSessionId == null
          ? null
          : await snapshotTranscriptTree(projectsDir, resumeSessionId);
        const spendBaselineAvailable = resumeSessionId == null
          || Object.hasOwn(transcriptBaseline ?? {}, `${resumeSessionId}.jsonl`);
        if (!spendBaselineAvailable) {
          reportDegrade("resume-spend-baseline-unavailable", new Error(`no reliable transcript baseline for ${resumeSessionId}`));
        }
        const settlementContext = { projectsDir, transcriptBaseline, spendBaselineAvailable };
        ctx.loopDrive?.recordSettlementContext?.(settlementContext);

        const brief = {
          itemRef: item.ref,
          worktreeCwd: ctx.workspace.projectRoot,
          task: launchPhase,
          command: launchCommand,
          // A resumed session already holds the tree context. A cold fix — including
          // every unavailable/pruned/other-node target — receives the compiled brief.
          ...(resumeSessionId == null && phaseContext != null ? { context: phaseContext } : {}),
        };
        // 129/02 — under `--run` (and only then) stdin is the cancel channel. ARM AND RELEASE
        // ARE ONE BRACKET: the stream is resumed inside the same `try` whose `finally` pauses
        // it, so nothing that throws between the two can leave the child's stdin resumed. A
        // resumed-and-never-paused stdin holds the process open after the face has printed its
        // document — the child hangs until the parent's deadline kill (review round 1,
        // 2026-09-13, measured). Liveness is observed through the driver's own `onPtyLive`
        // (composed with the caller's) and the stop requested through its `signal`.
        let result;
        let cancel = null;
        try {
          cancel = lentRunId == null ? null : await armStdinCancel(ctx.stdin ?? process.stdin, baseOptions.onPtyLive);
          result = await driveInteractiveClaudeSession(brief, {
            ...driverOptions,
            autonomous,
            ...(cancel == null ? {} : { onPtyLive: cancel.onPtyLive, signal: cancel.signal }),
          });
        } finally {
          // The stop channel has nothing left to carry once there is nothing to stop.
          cancel?.release();
          // The end marker is flushed before the socket closes; a close fault is the stream's.
          await loopStream?.close().catch((error) => reportDegrade("drive-loop-session", error));
        }

        // Settle the run record so it never leaks a `running` row (the dedup guard would
        // otherwise block every later run on this item). done → done; failed → failed;
        // needs-input → a one-shot local drive cannot service a parked session, so it
        // settles failed (failureReason `needs-input`) rather than leaking a running row.
        if (runRecord) {
          // Ensure the captured session id is ON the record before settling — belt and
          // braces beside the awaited mid-run write above, and idempotent (a byte-identical
          // id is a no-op), so it costs nothing when that write already landed.
          //
          // F-06 (`VERIFICATION.md`, 2026-08-21) — this block's stated reason USED to be
          // "the driver invokes onSessionIdCaptured fire-and-forget, so a racing completeRun
          // could clobber the id back to null". That was false as of the F-04 fix and is
          // corrected here: the driver AWAITS that handler (`agent-session-driver.mjs:833`,
          // inside the watch chain `finish` awaits at `:887`), which is precisely why
          // awaiting the persist inside the handler closes the race. The write below is
          // kept for the path where the id surfaces only on the driver's terminal result.
          if (typeof result.sessionId === "string" && result.sessionId.length > 0) {
            await recordSessionId(item, { runId: runRecord.runId, sessionId: result.sessionId }).catch((error) =>
              reportDegrade("drive", error),
            );
          }
          const settled =
            result.outcome === "done" || result.outcome === "failed"
              ? {
                  outcome: result.outcome,
                  failureReason: result.outcome === "failed" ? (result.failureReason ?? "agent_error") : null,
                }
              : { outcome: "failed", failureReason: "needs-input" };
          // 222/01 — the verdict is recorded on the review run before it settles; it is what the
          // report validates to, never what the exit says.
          if (prepared != null) result = { ...result, review: await settleReview({ item, ctx, runId: runRecord.runId, prepared, outcome: result.outcome }) };
          if (ownsRun) try {
            const spend = spendBaselineAvailable ? await settleSpendFromTranscript(item, {
              runId: runRecord.runId,
              projectsDir,
              baseline: transcriptBaseline,
              exitReason: result.outcome === "done" ? "final_output" : "error",
              now: new Date().toISOString(),
            }) : { stamped: false, reason: "resume-baseline-unavailable" };
            if (!spend.stamped && !["already-settled", "resume-baseline-unavailable"].includes(spend.reason)) {
              reportDegrade("drive-spend-unavailable", new Error(spend.reason ?? "unknown"));
            }
            // 134/03 (ADR-003 §4): the spend was settled (or withheld) just above against the
            // resume baseline; the seam stamps the person's answers from this drive's directory.
            await transitionRunComplete(
              item,
              { runId: runRecord.runId, ...settled, now: new Date().toISOString() },
              { trackingWorkspace: ctx.workspace, projectsDir, spendSettled: true },
            );
          } catch (error) {
            reportDegrade("drive", error);
          }
        }

        // 129/02 (ADR-005 §2) — `settlementContext` rides the result of every real drive, lent
        // or owned, so a PARENT process can settle spend against the baseline this launch took.
        return { ref: item.ref, phase, command, ...result, settlementContext };
      },

      cli: {
        route: ["work", "drive", phase],
        spec: {
          usage: phase === "repair"
            ? "aof work drive repair <ref> --run <id> --halt <file> [--autonomous] [--thinking LEVEL] [--model ID] [--dry-run] [--json]"
            : phase === "review"
              ? "aof work drive review <story or task ref> [--lens code|security] [--since <commit>] [--run <id>] [--review <file>] [--thinking LEVEL] [--model ID] [--autonomous] [--dry-run] [--json]"
              : `aof work drive ${phase} <ref> [--run <id>] [--fix <file>] [--answer <file>] [--thinking LEVEL] [--model ID] [--all] [--autonomous] [--dry-run] [--json]`,
          flags: {
            dryRun: { type: "boolean", description: "report the phase directive without starting an agent session" },
            run: { type: "string", description: "the lent run id: mint and settle nothing, heartbeat this record, and take stdin's end as the stop (a loop's child drive)" },
            fix: { type: "string", description: "a JSON file holding the fix transport; honoured by build only" },
            answer: { type: "string", description: "an answered ask file: resume the lent run's own session with the answer typed as its first input" },
            thinking: { type: "string", description: "the effort this session thinks at (low, medium, high, xhigh, max; extra-high is xhigh), over the phase's configured effort" },
            model: { type: "string", description: "the model this session runs on, over the phase's configured session model" },
            autonomous: { type: "boolean", description: "settle decisions from evidence in refine, build, verify and repair" },
            all: { type: "boolean", description: "refine only: break the item down and author every contract in this one session (/aof:refine --all)" },
            review: { type: "string", description: "review only: a JSON file holding the pass context — buildRun, changeBaseline (the tree before the build or fix) and priorBlockers" },
            lens: { type: "string", description: "review only: the lens to judge through — code (the default) or security, the plan's security-review step" },
            since: { type: "string", description: "review only: the commit the story's change starts from, when no recorded build names it — a story built by hand, or, with --lens security, a build whose recorded change is missing or stale" },
            halt: { type: "string", description: "repair only: the hand-over file the loop wrote for the halt (loop-repairs/<runId>.json under the aof home), typed to the session as /aof:repair <ref> <file>" },
            decide: { type: "string", description: "assess only: decide Go or No-go for this item after the named spike, from its Finding (/aof:assess <ref> --decide <spike>)" },
          },
        },
        argv: (positionals, options) => ({
          ref: positionals[0],
          ...(options.dryRun === true ? { dryRun: true } : {}),
          ...(typeof options.run === "string" ? { run: options.run } : {}),
          ...(typeof options.fix === "string" ? { fix: options.fix } : {}),
          ...(typeof options.answer === "string" ? { answer: options.answer } : {}),
          ...(typeof options.thinking === "string" ? { thinking: options.thinking } : {}),
          ...(typeof options.model === "string" ? { model: options.model } : {}),
          ...(options.autonomous === true ? { autonomous: true } : {}),
          ...(options.all === true ? { all: true } : {}),
          ...(typeof options.halt === "string" ? { halt: options.halt } : {}),
          ...(typeof options.review === "string" ? { review: options.review } : {}),
          ...(typeof options.lens === "string" ? { lens: options.lens } : {}),
          ...(typeof options.since === "string" ? { since: options.since } : {}),
          ...(typeof options.decide === "string" ? { decide: options.decide } : {}),
        }),
        render(result) {
          if (result.outcome == null) {
            const model = result.model == null ? "the default model" : `${result.model.id} (${result.model.source})`;
            return `${result.ref} — drive ${result.phase}: ${result.command} on ${model} at effort ${result.effort.level} (${result.effort.source}; dry run, no session started).`;
          }
          const session = result.sessionId == null ? "no session id" : `session ${result.sessionId}`;
          const failure = result.failureReason == null ? "" : ` (${result.failureReason})`;
          // 222/01 — a review names its verdict: the validated report's, or why the pass is incomplete.
          const review = result.review == null ? ""
            : result.review.status === "complete" ? ` Review: ${result.review.verdict} (${result.review.findings.length} finding(s), ${result.review.blockers.length} Blocker(s)).`
            : ` Review: incomplete (${result.review.reason}).`;
          return `${result.ref} — drive ${result.phase}: ${result.outcome}${failure}, ${session}.${review}`;
        },
        json: (result) => result,
      },
    };
  }

  const refineDriverCommand = createPhaseDriverCommand("refine");
  const buildDriverCommand = createPhaseDriverCommand("build");
  const verifyDriverCommand = createPhaseDriverCommand("verify");
  const repairDriverCommand = createPhaseDriverCommand("repair");
  const reviewDriverCommand = createPhaseDriverCommand("review");
  const assessDriverCommand = createPhaseDriverCommand("assess");

  return Object.freeze({
    assessDriverCommand,
    driveNativePhase: driveNative,
    PHASE_MODE_FLAGS,
    composeFixInput,
    buildDriverCommand,
    createPhaseDriverCommand,
    phaseCommand,
    refineDriverCommand,
    repairDriverCommand,
    reviewDriverCommand,
    resolvePhaseResumeTarget,
    verifyDriverCommand
  });
}

// A recovery is deliberately independent of the phase launcher's retry and fix flags.
export function createDecisionCommand(ports) {
  const coordinate = async (input, ctx, mode) => {
    const { coordinateDecision } = await import("../decision-review/coordinator.mjs");
    return coordinateDecision(ports, input, ctx, mode);
  };
  const decisionReviewCommand = {
    id: "work:drive-decision-review",
    input: { type: "object", properties: { ref: { type: "string" }, checkpoint: { type: "string" }, all: { type: "boolean" }, autonomous: { type: "boolean" }, skipDecisionReview: { type: "string" },
      challenge: { type: "string" }, challenges: { type: "boolean" }, reconcile: { type: "string" } },
      required: ["ref"], additionalProperties: false },
    async run(input, ctx) {
      if (input.challenge != null || input.challenges || input.reconcile != null) {
        if (Object.keys(input).length !== 2 || !/^\d+$/u.test(input.ref)) {
          throw commandError("Name one owner and one decision action.", "invalid-input", 400);
        }
        return ports.report(input, ctx);
      }
      return coordinate(input, ctx, ctx.decisionAnswer ? "answer" : input.checkpoint != null ? "checkpoint" : "direct");
    },
    cli: {
      route: ["work", "drive", "decision-review"],
      spec: { usage: "aof work drive decision-review <owner> [--checkpoint <scope> [--all] [--autonomous] | --skip-decision-review <reason> | --challenge <file> | --challenges | --reconcile <file>] [--json]",
        flags: { checkpoint: { type: "string", description: "save the unfinished refine scope and report admission without launching" },
          all: { type: "boolean", description: "preserve whole-item refinement" },
          autonomous: { type: "boolean", description: "preserve autonomous refinement" },
          challenge: { type: "string", description: "record reliance, an evidence request or a contradiction from project JSON" },
          challenges: { type: "boolean", description: "list decision records and pending contradictions" },
          reconcile: { type: "string", description: "publish reconciled contracts and checks from project JSON" },
          skipDecisionReview: { type: "string", description: "record an operator exception for this revision only" } } },
      argv(positionals, options) {
        if (positionals.length !== 1) throw commandError("Name one decision owner", "invalid-input", 400);
        return { ref: positionals[0], ...(options.checkpoint != null ? { checkpoint: options.checkpoint } : {}),
          ...(options.all === true ? { all: true } : {}), ...(options.autonomous === true ? { autonomous: true } : {}),
          ...(options.challenge != null ? { challenge: options.challenge } : {}),
          ...(options.challenges ? { challenges: true } : {}),
          ...(options.reconcile != null ? { reconcile: options.reconcile } : {}),
          ...(options.skipDecisionReview !== undefined ? { skipDecisionReview: options.skipDecisionReview } : {}) };
      },
      json: result => result,
      render: result => result.message,
    },
  };
  return { decisionReviewCommand, coordinateDecision: coordinate,
    resumeDecision: (input, ctx) => /^\d+$/u.test(input.ref) ? coordinate(input, ctx, "resume") : null };
}
