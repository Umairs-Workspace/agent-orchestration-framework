// Core assembly: construct once per application; collaborators are supplied explicitly.
const managedCodexAssets = async config => (await import("../../../work/bundle.mjs")).managedCodexAssets(config);
async function guidanceBrief(workspace, request) {
  return (await import("@aof/work/guardrails/brief")).guidanceBrief(workspace, request);
}
async function decisionInputs(config, runtime) {
  const { loadBundle, renderBundleOutputsWithConfig } = await import("../../../work/bundle.mjs");
  const { extractAdrBlocks, PHASE_BRIEF_MAX_CHARS } = await import("@aof/work/phase-brief");
  const { readDecisionRevision, challengeSubject } = await import("@aof/work/decision-review");
  const { RECORD_DOC_BY_TYPE } = await import("@aof/work/identity");
  const { readDecisions } = await import("@aof/contracts/decision-record");
  const { listItems } = await import("@aof/work/discovery");
  const outputs = renderBundleOutputsWithConfig(loadBundle({ config }), config, { runtimes: [runtime] });
  const lens = outputs.find(o => o.path.replaceAll("\\", "/").endsWith("/workflows/decision-review.md"));
  return { lens, recordDocs: RECORD_DOC_BY_TYPE, readDecisionRevision, challengeSubject, extractAdrBlocks, readDecisions, listItems, limit: PHASE_BRIEF_MAX_CHARS };
}
import { currentRunRecords } from "@aof/contracts/legacy-run-values";
import { createDecisionCommand, createPhaseDrivers } from "@aof/work-loop/commands/drive";
import { compileBriefForItem } from "@aof/work/phase-brief-read";
import {
  normalizeEffort,
  resolveSessionLaunch,
  THINKING_UNKNOWN_LEVEL,
  thinkingUnknownLevelMessage,
} from "@aof/execution/session-model";
import { buildRunAttribution } from "@aof/execution/otel-attribution";

import { resolveExecution, resolveExecutionResume, validateExecutionEnvelope, resolvePhaseRuntimes, nativeAdvisorFor, codeReviewSetting } from "@aof/execution/runtime-selection";
import { resolveWorkspaceId } from "@aof/mesh/workspace-identity";
import { CLAUDE_HOOK_ASSISTANT } from "@aof/mesh/session-spawn-directive";
import { createTestRecord } from "@aof/work/testing/record";
import { runBounded } from "@aof/execution/bounded-process";

export function assembleCommandsDrive({ checkDecisions, commandsAssess, meshLauncherLockServices, commandsRunRetryServices, runtimeSessionServices, loopAskServices, agentSessionDriverServices, claudeTrustServices, degradeServices, runStoreServices, loopAskRequestServices, runHeartbeatConsumptionServices, effectsRunTransitionsServices, runSessionCaptureServices, commandsResolveServices, workObserveServices, runSpendIngestServices, meshStoreServices, meshTerminalRelayBridgeServices, meshSessionServices, commandsMeshSessionServices }) {
  // Core composition; @aof/work-loop owns the implementation.

  const { driveInteractiveClaudeSession } = agentSessionDriverServices;
  const { INTERACTIVE_COMMAND_READY_DELAY_MS } = agentSessionDriverServices;
  const { ensureWorktreeTrusted, ensureRepositoryApproved, repositoryRootOf, readRepositoryApprovals } = claudeTrustServices;

  const { reportDegrade } = degradeServices;
  // 229/06 (ADR-007 §3) — the loop reads every run record through the translation table, so a loop declared
  // before the rename resumes at its build step. The record on disk is never rewritten.
  const readRuns = async (item) => currentRunRecords(await runStoreServices.readRuns(item));
  const { recordSessionId } = runStoreServices;
  const { ASK_STATES } = loopAskRequestServices;
  const { readAsk } = loopAskRequestServices;
  const { readConsumedHeartbeatAt } = runHeartbeatConsumptionServices;
  const { transitionRunStart } = effectsRunTransitionsServices;
  const { transitionRunComplete } = effectsRunTransitionsServices;

  const { captureSessionIdOnRecord } = runSessionCaptureServices;
  const { resolveItemExact } = commandsResolveServices;
  const { requireLocalCheckout } = commandsResolveServices;
  const { claudeProjectsDir } = workObserveServices;
  const { settleSpendFromTranscript } = runSpendIngestServices;
  const { snapshotTranscriptTree } = runSpendIngestServices;

  // 222/01 — a review's change is snapshot with the ONE worktree content-key producer (FF-19004).
  const { treeKey } = createTestRecord({ runBounded, reportDegrade });

  const implementation = createPhaseDrivers({ checkDecisions, assess: commandsAssess?.assessCommand.run,
    decisionInputs,
    snapshots: { treeKey, reviewCapture: runStoreServices.reviewCapture },
    runtimeSession: runtimeSessionServices,
    nativeAsks: loopAskServices,
    execution: { managedCodexAssets, resolveExecution, resolveExecutionResume, validateExecutionEnvelope, resolvePhaseRuntimes, nativeAdvisorFor, codeReviewSetting },
    sessionDriver: { driveInteractiveClaudeSession, INTERACTIVE_COMMAND_READY_DELAY_MS },
    trust: { ensureWorktreeTrusted, ensureRepositoryApproved, repositoryRootOf, readRepositoryApprovals },
    briefCompiler: { compileBriefForItem, guidanceBrief },
    sessions: { normalizeEffort, resolveSessionLaunch, THINKING_UNKNOWN_LEVEL, thinkingUnknownLevelMessage },
    diagnostics: { reportDegrade },
    runs: { readRuns, recordSessionId, recordRuntimeEvent: runStoreServices.recordRuntimeEvent, parkRunAsk: runStoreServices.parkRunAsk, recordReviewResult: runStoreServices.recordReviewResult },
    askRequests: { ...loopAskRequestServices, ASK_STATES, readAsk },
    heartbeats: { readConsumedHeartbeatAt, enqueueHeartbeat: runHeartbeatConsumptionServices.enqueueHeartbeat },
    transitions: { transitionRunStart, transitionRunComplete },
    attribution: { buildRunAttribution },
    sessionCapture: { captureSessionIdOnRecord },
    items: { resolveItemExact, requireLocalCheckout },
    transcripts: { claudeProjectsDir },
    spend: { settleSpendFromTranscript, snapshotTranscriptTree },
    // 162/ADR-001 §3 + ADR-002 §2 — a loop drive's stream: this node's own terminal ingress,
    // and the hook's own session key, so the child upserts the record the hook writes. A
    // composition that supplies no ingress (a fixture) composes no stream at all.
    loopSession: meshTerminalRelayBridgeServices == null ? null : {
      openTerminalIngressClient: ({ workspace, ...options }) => meshTerminalRelayBridgeServices.openTerminalIngressClient({
        readAddress: () => meshStoreServices.readTerminalIngress(workspace),
        ...options,
      }),
      pingSession: meshSessionServices.pingSession,
      resolveNodeId: commandsMeshSessionServices.resolveNodeId,
      resolveWorkspaceId,
      // The label Claude's own hooks key the record by (191/ADR-002 amendment §4): one home.
      assistant: CLAUDE_HOOK_ASSISTANT,
    },
  });

  const PHASE_MODE_FLAGS = implementation.PHASE_MODE_FLAGS;
  const composeFixInput = implementation.composeFixInput;
  const buildDriverCommand = implementation.buildDriverCommand;
  const createPhaseDriverCommand = implementation.createPhaseDriverCommand;
  const phaseCommand = implementation.phaseCommand;
  const refineDriverCommand = implementation.refineDriverCommand;
  const repairDriverCommand = implementation.repairDriverCommand;
  const resolvePhaseResumeTarget = implementation.resolvePhaseResumeTarget;
  const verifyDriverCommand = implementation.verifyDriverCommand;

  const decision = createDecisionCommand({
    resolveWorkspaceId, resolveItemExact, requireLocalCheckout, readRuns, resolveExecution,
    assess: commandsAssess?.assessCommand.run,
    transitionRunStart, transitionRunComplete, runs: runStoreServices, askRequests: loopAskRequestServices,
    askEnvFor: loopAskServices.askEnvFor, driver: implementation.reviewDriverCommand,
    lock: meshLauncherLockServices?.acquireMeshLauncherLock, ceiling: commandsRunRetryServices?.resolveAttemptCeiling,
    async report(input, ctx) {
      const item = await resolveItemExact(ctx, input.ref);
      requireLocalCheckout(item, input.ref);
      const { recordChallenge, reconcileChallenge } = await import("@aof/work/decision-review");
      if (input.reconcile != null) {
        const env = loopAskServices.askEnvFor(ctx);
        if (ctx.loopDrive || env.AOF_RUN_ID || env.AOF_LOOP_RUN_ID || env.AOF_LOOP_RESULT_FILE) {
          const { commandError } = await import("@aof/contracts/error");
          throw commandError("Only the operator can reconcile a challenge.", "decision-answer-operator", 409);
        }
        return reconcileChallenge(ctx.workspace, item, input.reconcile, readRuns);
      }
      return recordChallenge(ctx.workspace, input);
    },
    async selection() {
      const { resolveDecisionReview } = await import("@aof/execution/runtime-selection");
      const { decisionHistory, decisionSubject, readPlan } = await import("@aof/work/plan-store");
      const { challengeSubject } = await import("@aof/work/decision-review");
      return { challengeSubject, resolveDecisionReview, decisionHistory, decisionSubject, readPlan };
    },
  });
  return { ...decision, guidanceBrief, PHASE_MODE_FLAGS, composeFixInput, buildDriverCommand, createPhaseDriverCommand, phaseCommand, refineDriverCommand, repairDriverCommand, resolvePhaseResumeTarget, verifyDriverCommand, reviewDriverCommand: implementation.reviewDriverCommand, assessDriverCommand: implementation.assessDriverCommand, driveNativePhase: implementation.driveNativePhase };
}
