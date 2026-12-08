// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createMeshRekeyCommands } from "@aof/mesh/commands/rekey";

export function assembleCommandsMeshRekey({ globalWorkStoreServices, workspaceServices, workServices, effectsJournalServices, loopAskRequestServices, loopStopRequestServices, notifyAskMessagesServices, meshWorkerRepoAdmissionServices, meshLauncherLockServices }) {
  // Core composition for mesh-owned commands: the participants of 224/01 and 224/02 over the
  // stores, record homes and pin seam this application already opens, in ADR-002's order.

  const { openGlobalWorkProjectionStore } = globalWorkStoreServices;
  const { globalMeshPaths } = workspaceServices;
  const { loadWorkspace } = workServices;
  const { openEffectsJournal, effectsJournalPath } = effectsJournalServices;
  const { pinWorkspaceIdInCheckout, meshCheckoutPath } = meshWorkerRepoAdmissionServices;
  const { acquireMeshLauncherLock } = meshLauncherLockServices;

  // The engine, its participants and the register are loaded here, when a rekey previews or
  // applies, and by no other verb: every `aof` command loads this binding (160/FF-16004).
  let engine = null;
  const rekey = async () => {
    if (engine) return engine;
    const [{ createRekeySqliteParticipants }, { createRekeyFileParticipants }, { createKnownOnNode, createWorkspaceRekey }, { resolveWorkspaceId }] = await Promise.all([
      import("@aof/mesh/rekey-sqlite-participants"),
      import("@aof/mesh/rekey-file-participants"),
      import("@aof/mesh/workspace-rekey"),
      import("@aof/mesh/workspace-identity"),
    ]);
    const sqlite = createRekeySqliteParticipants({ openGlobalWorkProjectionStore, openEffectsJournal, projectionStorePath: (options) => (options.paths ?? globalMeshPaths(options)).databasePath, effectsJournalPath });
    const files = createRekeyFileParticipants({ globalMeshPaths, askRequests: loopAskRequestServices, stopRequests: loopStopRequestServices, askMessages: notifyAskMessagesServices, loadWorkspace, resolveWorkspaceId, pinWorkspaceIdInCheckout, meshCheckoutPath });
    const stores = [
      { name: "projection", participant: sqlite.projection },
      { name: "journal", participant: sqlite.journal },
      { name: "files", participant: files },
    ];
    const isKnownOnNode = createKnownOnNode({ openGlobalWorkProjectionStore, globalMeshPaths });
    engine = createWorkspaceRekey({ stores, acquireMeshLauncherLock, globalMeshPaths, isKnownOnNode });
    return engine;
  };
  const previewRekey = async (options) => (await rekey()).previewRekey(options);
  const applyRekey = async (options) => (await rekey()).applyRekey(options);
  const { meshRekeyCommand } = createMeshRekeyCommands({ previewRekey, applyRekey });

  return { previewRekey, applyRekey, meshRekeyCommand };
}
