// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createDiagramPlanCommand } from "@aof/diagrams/commands/plan";
import { planLoopWaves } from "@aof/work/ready-wave";
import { loopDispatchConcurrencyFromConfig } from "@aof/contracts/loop-bounds";
import { planDirFor, readPlanFile } from "@aof/work/plan-store";
import { generatorFor } from "@aof/diagrams/generators";

export function assembleCommandsDiagramPlan({ configInspectServices, commandsResolveServices, workDispatchServices }) {
  // Core constructs this application service from its owning package.

  const { resolveWorkDiagrams } = configInspectServices;

  const { requireLocalCheckout } = commandsResolveServices;
  const { resolveItemExact } = commandsResolveServices;

  const { dispatchConcurrencyFromConfig } = workDispatchServices;
  const { narrowDispatchBound } = workDispatchServices;

  // 145 — the loop's own lane bound, resolved as the loop's dispatch admission resolves it: the
  // pool's `work.dispatch.concurrency`, narrowed by `work.loop.dispatch.concurrency`. 229/01: the
  // plan diagram draws a milestone's build waves with it, and reads the plan through its one store.
  const loopLaneBound = (workspace) => narrowDispatchBound(dispatchConcurrencyFromConfig(workspace), loopDispatchConcurrencyFromConfig(workspace));

  const { diagramPlanCommand } = createDiagramPlanCommand({ resolveWorkDiagrams, generatorFor, requireLocalCheckout, resolveItemExact, planLoopWaves, loopLaneBound, readPlanFile, planDirFor });

  return { diagramPlanCommand };
}
