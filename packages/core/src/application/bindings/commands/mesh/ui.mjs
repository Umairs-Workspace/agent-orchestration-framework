// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createMeshUiCommands } from "@aof/mesh/commands/ui";
import { readBuildInfo, buildInfoString } from "../../../../build-info.mjs";

export function assembleCommandsMeshUi({ meshUiServeServices, meshTerminalMirrorServices, meshTerminalRelayBridgeServices, diagnosticsLogServices, workServices, meshLauncherServices, meshPresenceServices, degradeServices, commandsMeshIdentityServices, runStoreServices, provideMeshDeclarations }) {
  // Core composition for mesh-owned commands.

  const { serveMeshUi } = meshUiServeServices;
  const { meshUiProbe } = meshUiServeServices;
  const { DEFAULT_MESH_UI_PORT } = meshUiServeServices;
  const { createTerminalMirrorSubscriberTransport } = meshTerminalMirrorServices;
  const { startTerminalMirrorSubscriber } = meshTerminalMirrorServices;
  const { createTerminalRelayPushTransport } = meshTerminalRelayBridgeServices;

  const { createApplicationLogSink: createMeshLogSink } = diagnosticsLogServices;
  const { loadWorkspace } = workServices;
  // 167/ADR-001 — the `ui` daemon's cost snapshot: this node's id, resolved as the serve daemon
  // resolves it, and the one writer under meshDir.
  const { resolveNodeIdentity } = meshLauncherServices;
  const { publishCostSnapshot } = meshPresenceServices;
  const { reportDegrade } = degradeServices;
  // 167/ADR-011 — `mesh:status` itself, run in this daemon for the desktop app that started it.
  // Loaded on that one start, so no other command pays for it.
  const { meshStatusCommand } = commandsMeshIdentityServices;
  const { readRuns } = runStoreServices;
  const openNodeStatus = async (options) => {
    const { createNodeStatusReader } = await import("@aof/mesh/node-status");
    return createNodeStatusReader({ loadWorkspace, meshStatusCommand, loadDeclarations: () => provideMeshDeclarations(), readRuns, reportDegrade }).openNodeStatus(options);
  };

  const { meshUiCommand } = createMeshUiCommands({ serveMeshUi, meshUiProbe, DEFAULT_MESH_UI_PORT, createTerminalMirrorSubscriberTransport, startTerminalMirrorSubscriber, createTerminalRelayPushTransport, readBuildInfo, buildInfoString, createMeshLogSink, loadWorkspace, resolveNodeIdentity, publishCostSnapshot, openNodeStatus, reportDegrade });

  return { meshUiCommand };
}
