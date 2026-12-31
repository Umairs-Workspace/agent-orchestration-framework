// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createItemStatusCommand } from "@aof/work/commands/item-status";
import { configuredCodeReview } from "@aof/execution/session-model";

export function assembleCommandsItemStatus({ gateChanges, checkTargeted, checkDecisions, commandsResolveServices, effectsItemTransitionsServices, globalWorkPublisherServices, workDoctorServices, meshWorktreeServices, notifyNotifyServices, runStoreServices, commandsRatchetServices, commandsAuditServices, askEnvFor }) {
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
  // 228/ADR-001 §3 — the move to review runs the registered ratchet, never a second copy of base
  // resolution, and reads and drops the story's contract snapshot through the ratchet's own git port.
  const { ratchetCommand, contractSnapshot } = commandsRatchetServices;
  const codeReviewConfigured = (config) => configuredCodeReview(config) !== undefined;
  // 228/ADR-002 §2 — a milestone's acceptance runs the registered audit command, scoped to that milestone, in
  // process: the same `run` the CLI's `aof work audit <ref>` reaches, so the census lane never runs here.
  const { auditCommand } = commandsAuditServices;
  const auditItem = (ref, ctx) => auditCommand.run({ scope: ref }, ctx);

  const { CODE_REVIEW_MISSING, GATE_MISSING, GATE_RED, OVERRIDE_REASON_REQUIRED, SKIP_REASON_REQUIRED, SKIP_SCOPE, codeReviewOwed, itemStatusCommand } = createItemStatusCommand({ gateChanges, checkTargeted, specContent: commandsRatchetServices.specContent, runRecordPath: runStoreServices.runRecordPath, runNodeRecordPath: runStoreServices.runNodeRecordPath, checkDecisions, reviewCapture: runStoreServices.reviewCapture, resolveItem, resolveItemExact, requireLocalCheckout, transitionItemStatus, renderWithPropagationWarnings, threadPropagationWarnings, doctorWork, headCommit, buildNotifyEnvelope, notify, readRuns, recordReviewResult, codeReviewConfigured, ratchetCommand, contractSnapshot, auditItem, askEnvFor });

  return { CODE_REVIEW_MISSING, GATE_MISSING, GATE_RED, OVERRIDE_REASON_REQUIRED, SKIP_REASON_REQUIRED, SKIP_SCOPE, codeReviewOwed, itemStatusCommand };
}
