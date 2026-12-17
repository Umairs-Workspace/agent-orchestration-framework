// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createAuditCommand } from "@aof/work/commands/audit";
import { AOF_HOOK_MARKER, claudeSettingsPath } from "../../../claude-settings.mjs";

export function assembleCommandsAudit({ workLoopsServices, workToolchainServices, workAuditCensusServices, workAuditEvidenceServices, workAuditReportServices, workAuditPromptLayerServices, workAuditDeclaredBoundsServices }) {
  // Core composition for work-owned audit commands.

  const { loadLoops } = workLoopsServices;
  const { AUDIT_ENVELOPE_KEYS } = workAuditReportServices;
  const { escalates } = workAuditReportServices;
  const { launchRunner, resolveTestToolchain, FILE_TOKEN } = workToolchainServices;
  const { walkSuiteFiles } = workAuditCensusServices;
  const { runEvidence } = workAuditEvidenceServices;
  const { runAudit } = workAuditReportServices;

  const { ROLE_WORDS, HELPER_AGENTS } = workAuditPromptLayerServices;
  const { declaredBoundValues } = workAuditDeclaredBoundsServices;

  const { DEFAULT_ANCHOR_STALE_DAYS, anchorWindowFromConfig, auditCommand, readAuditedSettings, registerItems, resolveRoleRouting } = createAuditCommand({ loadLoops, AUDIT_ENVELOPE_KEYS, escalates, runAudit, runEvidence, launchRunner, resolveTestToolchain, FILE_TOKEN, walkSuiteFiles, AOF_HOOK_MARKER, claudeSettingsPath, ROLE_WORDS, HELPER_AGENTS, declaredBoundValues });

  return { DEFAULT_ANCHOR_STALE_DAYS, anchorWindowFromConfig, auditCommand, readAuditedSettings, registerItems, resolveRoleRouting };
}
