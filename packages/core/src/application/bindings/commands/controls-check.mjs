// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createControlsCheckCommand as create, resolveAnchorAuthorities as resolve, validateControls } from "@aof/work-graph/commands/controls-check";
import { assetBase } from "../../../asset-base.mjs";

export function assembleCommandsControlsCheck({ workLoopsServices }) {
  // Core composition for core asset policy and the graph loader.

  const { loadLoops, resolveFrameworkModule } = workLoopsServices;

  const getFrameworkRoot = () => assetBase("version");
  function createControlsCheckCommand(options = {}) {
    return create({ loadLoops, getFrameworkRoot, resolveFrameworkModule, ...options });
  }
  function resolveAnchorAuthorities(model, workspace, options = {}) {
    return resolve(model, workspace, { getFrameworkRoot, resolveFrameworkModule, ...options });
  }

  return { createControlsCheckCommand, resolveAnchorAuthorities, validateControls };
}
