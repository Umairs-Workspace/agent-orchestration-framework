// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createMeshContribution } from "@aof/mesh/commands";

export function assembleCommandsMeshContribution({ commandsMeshIdentityServices, commandsMeshHeartbeatServices, commandsMeshRelayServices, commandsMeshInviteServices, commandsMeshJoinServices, commandsMeshRevokeServices, commandsMeshServeServices, commandsMeshGatewayServices, commandsMeshLogsServices, commandsMeshTerminalResumeServices, commandsMeshSessionVerbsServices, commandsMeshAssignServices, commandsMeshRecoverPushServices, commandsMeshRekeyServices, commandsMeshRepoServices, commandsMeshUiServices, commandsMeshDesktopServices }) {
  // Core composition for mesh-owned commands.

  const { meshIdentityCommand } = commandsMeshIdentityServices;
  const { meshStatusCommand } = commandsMeshIdentityServices;
  const { meshHeartbeatCommand } = commandsMeshHeartbeatServices;
  const { meshRelayCommand } = commandsMeshRelayServices;
  const { meshInviteCommand } = commandsMeshInviteServices;
  const { meshJoinCommand } = commandsMeshJoinServices;
  const { meshRevokeCommand } = commandsMeshRevokeServices;
  const { meshServeCommand } = commandsMeshServeServices;
  const { meshGatewayCommand } = commandsMeshGatewayServices;
  const { meshLogsCommand } = commandsMeshLogsServices;
  const { meshTerminalResumeCommand } = commandsMeshTerminalResumeServices;
  const { meshSessionStartCommand, meshSessionListCommand, meshSessionEndCommand } = commandsMeshSessionVerbsServices;
  const { meshAssignCommand } = commandsMeshAssignServices;
  const { meshRecoverPushCommand } = commandsMeshRecoverPushServices;
  const { meshRekeyCommand } = commandsMeshRekeyServices;
  const { meshRepoPublishCommand } = commandsMeshRepoServices;
  const { meshUiCommand } = commandsMeshUiServices;
  const { appInstallCommand } = commandsMeshDesktopServices;
  const { appRunCommand } = commandsMeshDesktopServices;
  const { appStopCommand } = commandsMeshDesktopServices;

  const { meshContribution } = createMeshContribution({ meshIdentityCommand, meshStatusCommand, meshHeartbeatCommand, meshRelayCommand, meshInviteCommand, meshJoinCommand, meshRevokeCommand, meshServeCommand, meshGatewayCommand, meshLogsCommand, meshTerminalResumeCommand, meshSessionStartCommand, meshSessionListCommand, meshSessionEndCommand, meshAssignCommand, meshRecoverPushCommand, meshRekeyCommand, meshRepoPublishCommand, meshUiCommand, appInstallCommand, appRunCommand, appStopCommand });

  return { meshContribution };
}
