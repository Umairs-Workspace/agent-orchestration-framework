


// Core supplies configured services; constructing command definitions performs no I/O.
export function createMeshContribution({ meshIdentityCommand, meshStatusCommand, meshHeartbeatCommand, meshRelayCommand, meshInviteCommand, meshJoinCommand, meshRevokeCommand, meshServeCommand, meshGatewayCommand, meshLogsCommand, meshTerminalResumeCommand, meshSessionStartCommand, meshSessionListCommand, meshSessionEndCommand, meshAssignCommand, meshRecoverPushCommand, meshRekeyCommand, meshRepoPublishCommand, meshUiCommand, appInstallCommand, appRunCommand, appStopCommand }) {
// The mesh feature owns its complete command surface; core only assembles this contribution.

const meshContribution = Object.freeze({
  name: '@aof/mesh',
  commands: Object.freeze([
    meshIdentityCommand,
    meshStatusCommand,
    meshHeartbeatCommand,
    meshRelayCommand,
    meshInviteCommand,
    meshJoinCommand,
    meshRevokeCommand,
    meshServeCommand,
    meshGatewayCommand,
    meshLogsCommand,
    meshTerminalResumeCommand,
    meshSessionStartCommand,
    meshSessionListCommand,
    meshSessionEndCommand,
    meshAssignCommand,
    meshRecoverPushCommand,
    meshRekeyCommand,
    meshRepoPublishCommand,
    meshUiCommand,
    appInstallCommand,
    appRunCommand,
    appStopCommand,
  ]),
});

return { meshContribution };
}

// Separate slice preserves the established registry order under the shared work namespace.
export function createResyncContribution(resyncCommand) {
  return { name: "@aof/mesh", commands: [resyncCommand] };
}
