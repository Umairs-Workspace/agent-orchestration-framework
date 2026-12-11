// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createControlsMapCommand } from "@aof/work-graph/commands/controls-map";
import * as api0 from "@aof/work-graph/commands/controls-map";

export function assembleCommandsControlsMap({ workLoopsServices }) {
  // Core composition; the work-graph package owns the command.

  const { loadLoops } = workLoopsServices;
  const controlsMapCommand = createControlsMapCommand({ loadLoops });

  return { ...api0, controlsMapCommand };
}
