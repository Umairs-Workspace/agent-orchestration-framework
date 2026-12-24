// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createClaudeTrust } from "@aof/agent-gateway/claude-trust";

export function assembleClaudeTrust({ degradeServices }) {
  // Core composition; execution owns claude-trust.

  const { reportDegrade } = degradeServices;

  const implementation = createClaudeTrust({ reportDegrade });
  const claudeProjectKey = implementation.claudeProjectKey;
  const ensureWorktreeTrusted = implementation.ensureWorktreeTrusted;
  // 215 — the main checkout's answer under work.loop.autoApprove, and the read the halt and doctor share.
  const ensureRepositoryApproved = implementation.ensureRepositoryApproved;
  const readRepositoryApprovals = implementation.readRepositoryApprovals;
  const repositoryRootOf = implementation.repositoryRootOf;

  return { claudeProjectKey, ensureWorktreeTrusted, ensureRepositoryApproved, readRepositoryApprovals, repositoryRootOf };
}
