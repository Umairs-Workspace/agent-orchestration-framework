// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createAssessCommand } from "@aof/work/commands/assess";
import { codeReviewSetting, decisionReviewSetting } from "@aof/execution/runtime-selection";

// The graph port a range's assessment asks (229/04): graph impact over files, as the code engine's
// `relations` answers it, reduced to the two answers the assessment reads — `{ files }` in the order
// asked, or `{ unavailable: "<why>" }` when the engine serves nothing or the graph is absent or unreadable.
// @aof/work imports no knowledge package, so this is the one place the two meet.
export const createGraphImpactPort = ({ relations }) => async (paths, ctx) => {
  const answer = await relations(paths, { projectRoot: ctx.workspace.projectRoot });
  if (answer.served === false) return { unavailable: answer.code ?? "not-served" };
  if (answer.unavailable) return { unavailable: answer.unavailable };
  return { files: answer.files };
};

export function assembleCommandsAssess({ runStoreServices, commandsResolveServices, commandsRunRetryServices, knowledgeEngineServices = null }) {
  // Core composition for the work-owned assessment: the attempt ceiling comes from its one resolver
  // (run-retry's, FF-6901), code review's setting from the one owner of execution choices, and a
  // range's coupling from the code engine's `relations` — the port graph impact reads (179/ADR-002).
  // Without the engine the port is absent, and a range reads its graph as unavailable: sequential.

  const { resolveItemExact, requireLocalCheckout } = commandsResolveServices;
  const { resolveAttemptCeiling } = commandsRunRetryServices;
  const relations = knowledgeEngineServices?.codeEngine?.relations;
  const graphImpact = typeof relations === "function" ? createGraphImpactPort({ relations }) : null;

  const { assessCommand } = createAssessCommand({ resolveItemExact, requireLocalCheckout, resolveAttemptCeiling, codeReviewSetting, decisionReviewSetting, readRuns: runStoreServices?.readRuns, graphImpact });

  return { assessCommand };
}
