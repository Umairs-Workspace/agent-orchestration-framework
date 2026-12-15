// Core assembly: construct once per application; collaborators are supplied explicitly.
import { managedCodexAssets } from "../../../work/bundle.mjs";
import { currentRunRecords } from "@aof/contracts/legacy-run-values";
import { createLoopShell } from "@aof/work-loop/commands/loop";
import { CONTROL_FINDING_CODES } from "@aof/work/audit/controls";
import {
  codeReviewLine,
  configuredCodeReview,
  configuredSessionModels,
  normalizeEffort,
  parseSessionChoices,
  resolveSessionTable,
  SESSION_PHASES,
  sessionTableLine,
} from "@aof/execution/session-model";
import { meshNodeIdOf } from "@aof/mesh/commands/gate";
import { createTestRecord } from "@aof/work/testing/record";
import { runBounded } from "@aof/execution/bounded-process";
import { resolveWorkspaceId } from "@aof/mesh/workspace-identity";

import { resolveDecisionReview, claudeModelFamily, resolveCodeReview, resolveExecution, resolveExecutionResume, withPlannedChoices } from "@aof/execution/runtime-selection";
import { readPlan, decisionSubject } from "@aof/work/plan-store";

export function assembleCommandsLoop({ checkDecisions, coordinateDecision, claudeTrustServices, runtimeSessionServices, workServices, loopProgressServices, loopCycleServices, commandsResolveServices, commandsGradeServices, runStoreServices, effectsRunTransitionsServices, degradeServices, meshWorktreeServices, loopWaveServices, loopChildDriveServices, loopAskServices, loopDiagServices, notifyNotifyServices, loopStopServices, loopStopRequestServices, provideCommandCore }) {
  // Core composition; @aof/work-loop owns the implementation.

  const { loadWorkspace } = workServices;
  const { decideBuildProgress } = loopProgressServices;
  const { evaluateProgressPolicy } = loopProgressServices;
  const { readProgressSamples } = loopProgressServices;

  const { LOOP_FIX_TRANSPORT_KEYS } = loopCycleServices;
  const { accumulatedRecord } = loopCycleServices;
  const { admitResumeBuildRun } = loopCycleServices;
  const { applyGradeBaseline } = loopCycleServices;
  const { boardConflictHalt } = loopCycleServices;
  const { budgetElapsedMs } = loopCycleServices;
  const { drivePhase } = loopCycleServices;
  const { drivenRow } = loopCycleServices;
  const { failingCountFromGrade } = loopCycleServices;
  const { fixTransport } = loopCycleServices;
  const { gradeFindings } = loopCycleServices;
  const { gradeRoute } = loopCycleServices;
  const { gradeStopCode } = loopCycleServices;
  const { gradeStopProducer } = loopCycleServices;
  const { gradeSummary } = loopCycleServices;
  const { measureGradeBaseline } = loopCycleServices;
  const { mergeGateFindings } = loopCycleServices;
  const { progressReportFacts } = loopCycleServices;
  const { readGradeBaseline } = loopCycleServices;
  const { recordBuildProgress } = loopCycleServices;
  const { retryUntilTerminal } = loopCycleServices;
  const { runBrief } = loopCycleServices;
  const { settleDriven } = loopCycleServices;
  const { settleStoryCycle } = loopCycleServices;
  const { settleCodeReview } = loopCycleServices;
  const { settleItemSteps, settleResumedReview } = loopCycleServices;
  const { transitionOptionsFor } = loopCycleServices;
  const { reenterPrimaryAsks } = loopCycleServices;
  // 147 — the repair of a lane halt, the launch's.
  const { repairLaneHalt } = loopCycleServices;

  const { resolveItemExact } = commandsResolveServices;
  const { declaredRubric, usableCommand } = commandsGradeServices;

  // 229/06 (ADR-007 §3) — the loop reads every run record through the translation table, so a loop declared
  // before the rename resumes at its build step. The record on disk is never rewritten.
  const readRuns = async (item) => currentRunRecords(await runStoreServices.readRuns(item));
  const { staleRunningRuns } = runStoreServices;
  const { transitionRunStart } = effectsRunTransitionsServices;
  const { transitionRunComplete } = effectsRunTransitionsServices;
  const { transitionStaleRunsReclaimed } = effectsRunTransitionsServices;
  const { reportDegrade } = degradeServices;
  const { commitWorktreeChanges } = meshWorktreeServices;
  const { resolveExec } = meshWorktreeServices;
  const { recordCommitTip } = meshWorktreeServices;
  const { reconcileLanes } = loopWaveServices;
  const { runWaveBuild } = loopWaveServices;
  const { spawnLaneDrive } = loopChildDriveServices;
  const { askBlockLines } = loopAskServices;
  const { askContext } = loopAskServices;
  const { askEnvFor } = loopAskServices;
  const { awaitAnswer } = loopAskServices;
  const { isParkedHalt } = loopAskServices;
  const { parkedHalt } = loopAskServices;
  const { installLoopDiagnostics } = loopDiagServices;
  const { loopDiagLogDir } = loopDiagServices;
  const { loopDiagScopeTag } = loopDiagServices;
  const { readLastLoopDiagEvent } = loopDiagServices;
  const { buildNotifyEnvelope } = notifyNotifyServices;
  const { notify } = notifyNotifyServices;
  const { handOffLoop } = loopStopServices;
  const { handOffStart } = loopStopServices;
  const { hostBootedAtMs } = loopStopServices;
  const { leftRunningLines } = loopStopServices;
  const { ownerHorizonFor } = loopStopServices;
  const { stopLoop } = loopStopServices;
  const { clearResumeRequest } = loopStopRequestServices;
  const { spendStartRequest } = loopStopRequestServices;
  const { loopStartsDir } = loopStopRequestServices;
  const { clearStopRequest } = loopStopRequestServices;
  const { createStopSource } = loopStopRequestServices;
  const { loopResumesDir } = loopStopRequestServices;
  const { loopStopsDir } = loopStopRequestServices;
  const { markStopHonoured } = loopStopRequestServices;
  const { readStopRequest } = loopStopRequestServices;
  const { stopRequestPath } = loopStopRequestServices;

  const implementation = createLoopShell({ checkDecisions, coordinateDecision,
    work: { loadWorkspace },
    progress: { decideBuildProgress, evaluateProgressPolicy, readProgressSamples },
    doctor: { CONTROL_FINDING_CODES },
    cycle: { LOOP_FIX_TRANSPORT_KEYS, accumulatedRecord, admitResumeBuildRun, applyGradeBaseline, boardConflictHalt, budgetElapsedMs, drivePhase, drivenRow, failingCountFromGrade, fixTransport, gradeFindings, gradeRoute, gradeStopCode, gradeStopProducer, gradeSummary, measureGradeBaseline, mergeGateFindings, progressReportFacts, readGradeBaseline, recordBuildProgress, retryUntilTerminal, runBrief, settleCodeReview, settleDriven, settleItemSteps, settleResumedReview, settleStoryCycle, transitionOptionsFor, reenterPrimaryAsks, repairLaneHalt },
    sessions: { resolveDecisionReview, managedCodexAssets, claudeModelFamily, codeReviewLine, configuredCodeReview, configuredSessionModels, normalizeEffort, parseSessionChoices, resolveSessionTable, SESSION_PHASES, sessionTableLine, resolveCodeReview, resolveExecution, resolveExecutionResume, withPlannedChoices, runtimeSession: runtimeSessionServices },
    // 229/ADR-001 §6 — the loop reads an item's plan through the plan's one store.
    plans: { readPlan, decisionSubject },
    items: { resolveItemExact },
    gradeCommand: { declaredRubric, usableCommand },
    placement: { meshNodeIdOf, resolveWorkspaceId },
    runs: { readRuns, staleRunningRuns },
    transitions: { transitionRunComplete, transitionRunStart, transitionStaleRunsReclaimed },
    diagnostics: { reportDegrade },
    worktrees: { commitWorktreeChanges, recordCommitTip, resolveExec },
    wave: { reconcileLanes, runWaveBuild },
    childDrive: { spawnLaneDrive, withDriveStatus: loopChildDriveServices.withDriveStatus },
    asks: { askBlockLines, askContext, askEnvFor, awaitAnswer, isParkedHalt, parkedHalt },
    loopDiagnostics: { installLoopDiagnostics, loopDiagLogDir, loopDiagScopeTag, readLastLoopDiagEvent },
    notifications: { buildNotifyEnvelope, notify },
    stops: { handOffLoop, handOffStart, hostBootedAtMs, leftRunningLines, ownerHorizonFor, stopLoop },
    // 222/02 — the build baseline is the one worktree-key producer's snapshot (FF-19004).
    snapshots: { treeKey: createTestRecord({ runBounded, reportDegrade }).treeKey },
    stopRequests: { clearResumeRequest, clearStopRequest, createStopSource, loopResumesDir, loopStartsDir, loopStopsDir, markStopHonoured, readStopRequest, spendStartRequest, stopRequestPath },
    // 215 — the read a halt on claude's trust or MCP prompt composes its remedy from.
    trust: { readRepositoryApprovals: claudeTrustServices.readRepositoryApprovals },
    // Core composition: the package never imports the assembled registry.
    invoke: async (id, input, ctx) => {
      const { invoke } = await provideCommandCore();
      return await invoke(id, input, ctx);
    },
  });

  const DOCTOR_GATE_CODES = implementation.DOCTOR_GATE_CODES;

  const PHASE_LOOPS = implementation.PHASE_LOOPS;
  const SHELL_LOOP_ID = implementation.SHELL_LOOP_ID;

  const admittedDoctorFindings = implementation.admittedDoctorFindings;

  const loopCommand = implementation.loopCommand;

  const renderLoopState = implementation.renderLoopState;
  const runLoopBody = implementation.runLoopBody;
  const runLoopLaunch = implementation.runLoopLaunch;

  return { DOCTOR_GATE_CODES, LOOP_FIX_TRANSPORT_KEYS, PHASE_LOOPS, SHELL_LOOP_ID, admitResumeBuildRun, admittedDoctorFindings, applyGradeBaseline, failingCountFromGrade, fixTransport, gradeFindings, gradeRoute, gradeStopCode, gradeStopProducer, gradeSummary, loopCommand, mergeGateFindings, readGradeBaseline, recordBuildProgress, renderLoopState, runLoopBody, runLoopLaunch };
}
