// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createAutoApproveCommand } from "@aof/work/commands/auto-approve";
import { ensureAofGitignore } from "../../../aof-gitignore.mjs";
import { localConfigWritePath } from "../../../workspace.mjs";

export function assembleCommandsAutoApprove({ claudeTrustServices }) {
  // Core composition for the work-owned auto-approve opt-in (215).

  const { repositoryRootOf } = claudeTrustServices;

  const { AUTO_APPROVE_FLAGS, autoApproveCommand, renderAutoApprove, runAutoApprove } = createAutoApproveCommand({ localConfigWritePath, ensureAofGitignore, repositoryRootOf });

  return { AUTO_APPROVE_FLAGS, autoApproveCommand, renderAutoApprove, runAutoApprove };
}
