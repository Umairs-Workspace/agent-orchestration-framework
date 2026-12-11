// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createControlsShowCommand } from "@aof/work-graph/commands/controls-show";
import * as api0 from "@aof/work-graph/commands/controls-show";

export function assembleCommandsControlsShow({ workLoopsServices }) {
  // Core composition; the work-graph package owns the command.

  const { loadLoops } = workLoopsServices;
  const controlsShowCommand = createControlsShowCommand({ loadLoops });

  return { ...api0, controlsShowCommand };
}
