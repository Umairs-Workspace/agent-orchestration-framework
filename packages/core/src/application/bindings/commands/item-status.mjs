// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createItemStatusCommand } from "@aof/work/commands/item-status";
import { configuredCodeReview } from "@aof/execution/session-model";

export function assembleCommandsItemStatus({ commandsResolveServices, effectsItemTransitionsServices, globalWorkPublisherServices, workDoctorServices, meshWorktreeServices, notifyNotifyServices, runStoreServices }) {
  // Core composition for work-owned item-status commands.

  const { resolveItem } = commandsResolveServices;
  const { resolveItemExact } = commandsResolveServices;
  const { requireLocalCheckout } = commandsResolveServices;
  const { transitionItemStatus } = effectsItemTransitionsServices;
  const { renderWithPropagationWarnings } = globalWorkPublisherServices;
  const { threadPropagationWarnings } = globalWorkPublisherServices;
  const { doctorWork } = workDoctorServices;
  const { headCommit } = meshWorktreeServices;
  const { buildNotifyEnvelope } = notifyNotifyServices;
  const { notify } = notifyNotifyServices;
  // 222/03 (ADR-004) — the code-review door reads the story's run records through the run store,
  // and whether `work.agents.codeReview` is configured through the session leaf's one reader.
  const { readRuns, recordReviewResult } = runStoreServices;
  const codeReviewConfigured = (config) => configuredCodeReview(config) !== undefined;

  const { CODE_REVIEW_MISSING, GATE_MISSING, GATE_RED, OVERRIDE_REASON_REQUIRED, SKIP_REASON_REQUIRED, SKIP_SCOPE, codeReviewOwed, itemStatusCommand } = createItemStatusCommand({ resolveItem, resolveItemExact, requireLocalCheckout, transitionItemStatus, renderWithPropagationWarnings, threadPropagationWarnings, doctorWork, headCommit, buildNotifyEnvelope, notify, readRuns, recordReviewResult, codeReviewConfigured });

  return { CODE_REVIEW_MISSING, GATE_MISSING, GATE_RED, OVERRIDE_REASON_REQUIRED, SKIP_REASON_REQUIRED, SKIP_SCOPE, codeReviewOwed, itemStatusCommand };
}
