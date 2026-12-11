// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createControlsRecordCommand } from "@aof/work-graph/commands/controls-record";
import * as api0 from "@aof/work-graph/commands/controls-record";

export function assembleCommandsControlsRecord({ workLoopsServices, runStoreServices, commandsResolveServices }) {
  // Core composition; the work-graph package owns the command.

  const { loadLoops } = workLoopsServices;
  const { readRuns } = runStoreServices;
  const { requireLocalCheckout } = commandsResolveServices;
  const { resolveItemExact } = commandsResolveServices;
  const controlsRecordCommand = createControlsRecordCommand({ loadLoops, readRuns, requireLocalCheckout, resolveItemExact });

  return { ...api0, controlsRecordCommand };
}
