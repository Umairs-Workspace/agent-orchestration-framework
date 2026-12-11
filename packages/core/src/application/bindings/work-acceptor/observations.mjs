// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createAcceptorObservations } from "@aof/work/acceptor/observations";

export function assembleWorkAcceptorObservations({ meshWorktreeServices }) {
  // Application composition for the work-owned dispatch-worktree folding.

  const { dispatchWorktreeSlug } = meshWorktreeServices;
  const { isUnderMeshDispatchWorktreesRoot } = meshWorktreeServices;
  const { meshDispatchWorktreesRoot } = meshWorktreeServices;

  const { foldDispatchWorktree } = createAcceptorObservations({ dispatchWorktreeSlug, isUnderMeshDispatchWorktreesRoot, meshDispatchWorktreesRoot });

  return { foldDispatchWorktree };
}
