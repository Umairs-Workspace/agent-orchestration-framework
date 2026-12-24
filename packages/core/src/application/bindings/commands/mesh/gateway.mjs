// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createMeshGatewayCommands } from "@aof/mesh/commands/gateway";
import { readBuildInfo, buildInfoString } from "../../../../build-info.mjs";
import { probeAgentGateway, startAgentGateway } from "../../../agent-gateway.mjs";

export function assembleCommandsMeshGateway({ diagnosticsLogServices }) {
  const { createApplicationLogSink: createMeshLogSink } = diagnosticsLogServices;
  const { meshGatewayCommand } = createMeshGatewayCommands({ probeAgentGateway, startAgentGateway, createMeshLogSink, readBuildInfo, buildInfoString });
  return { meshGatewayCommand };
}
