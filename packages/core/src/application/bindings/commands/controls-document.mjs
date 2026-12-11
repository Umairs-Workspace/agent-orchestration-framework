// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createControlsDocumentCommand } from "@aof/work-graph/commands/controls-document";
import * as api0 from "@aof/work-graph/commands/controls-document";

export function assembleCommandsControlsDocument({ provideCommandCore }) {
  // Core composition; the work-graph package owns the command.

  async function invokeRegistered(id, input, ctx) {
    const { invoke } = await provideCommandCore();
    return invoke(id, input, ctx);
  }
  const controlsDocumentCommand = createControlsDocumentCommand({ invokeRegistered });

  return { ...api0, controlsDocumentCommand };
}
