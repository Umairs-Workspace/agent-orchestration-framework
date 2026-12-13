// FF-22903 (milestone 229 / ADR-003) — THE LOOP READS ITS STEPS FROM THE PLAN.
//
// "`decideLoopPhase` and `settleStoryCycle` take their next step from `planSteps`. No work-loop module
//  holds its own ordered phase sequence."
//
// The engine imports nothing (53/ADR, `work-loop-determinism`), so "takes its next step from
// `planSteps`" has a measurable shape in three places, each checked here:
//   1. `planSteps` lives in `packages/work-loop/src/plan-steps.mjs` and takes the default plan from the
//      vocabulary's one home (`@aof/contracts/work-plan`, FF-22901), never from a list of its own;
//   2. the shell asks it for every offered item (`factsFor`, through `createPlanFacts`) and hands its answer to the engine, and the
//      gate's decision inside `settleStoryCycle` carries the same facts;
//   3. the engine's decision reads the handed-in steps: a chore or a spike with steps runs its build,
//      and with none it halts exactly as before, so a caller that never asked is answered unchanged.
// WHAT THIS DOES NOT SEE: the phase-validation lists in `runtime-invocation.mjs` (`["refine",
// "build", "verify"]` and the review phase), which name the phases a session may run, not the order
// an item runs them in.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { planSteps } from "../../../packages/work-loop/src/plan-steps.mjs";
import { PLAN_STEP_PHASES } from "../../../packages/contracts/src/work-plan.mjs";
import { decideLoopPhase } from "../../../packages/work-loop/src/engine.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const read = (rel) => readFile(path.join(repoRoot, rel), "utf8");

export const acdLoopReadsThePlanTests = [
  {
    name: "arch/229 FF-22903: planSteps takes the default plan from the vocabulary's one home",
    run: async () => {
      const source = await read("packages/work-loop/src/plan-steps.mjs");
      assert.match(source, /import \{[^}]*\bDEFAULT_PLAN_STEPS\b[^}]*\} from "@aof\/contracts\/work-plan"/u);
      assert.deepEqual(planSteps({ type: "chore" }).steps, ["build", "verify"]);
      assert.deepEqual(planSteps({ type: "story" }).steps, ["refine", "build", "verify"]);
      assert.equal(PLAN_STEP_PHASES.build, "build", "build is the phase the loop still calls continue");
    },
  },
  {
    // 229/02 review close: the step -> phase map was written out twice (the loop's ceilings and
    // runtime-selection's sessions), so a rename landing in one copy would silently skip the other.
    name: "arch/229 FF-22903: the step -> phase map has one home, and both of its readers import it",
    run: async () => {
      for (const rel of ["packages/work-loop/src/plan-steps.mjs", "packages/execution/src/runtime-selection.mjs"]) {
        const source = await read(rel);
        assert.match(source, /import \{[^}]*\bPLAN_STEP_PHASES\b[^}]*\} from "@aof\/contracts\/work-plan"/u, `${rel} imports the map`);
        assert.doesNotMatch(source, /\{\s*refine:\s*"refine",\s*build:\s*"build"/u, `${rel} writes no copy of its own`);
      }
    },
  },
  {
    name: "arch/229 FF-22903: the shell asks planSteps for each offered item, and the gate's decision carries its answer",
    run: async () => {
      const shell = await read("packages/work-loop/src/commands/loop.mjs");
      assert.match(shell, /import \{[^}]*\bcreatePlanFacts\b[^}]*\} from "\.\.\/plan-steps\.mjs"/u);
      assert.match(shell, /const planFactsOf = \(next, ctx\) => planFacts\.forItem\(next,/u, "the shell has one plan-facts reader");
      assert.match(shell, /const planned = await planFactsOf\(next, ctx\);/u, "factsFor asks the plan facts of each offered item");
      assert.match(shell, /planFactsFor: planFactsOf,/u, "the wave's lanes ask the same reader");
      assert.match(shell, /\.\.\.planFacts\.engineInputs\(facts\),\n\s+\.\.\.engineExtra/u, "nextDecision hands the plan facts to the engine");
      const steps = await read("packages/work-loop/src/plan-steps.mjs");
      assert.match(steps, /const facts = \{ plan: planSteps\(\{ type: next\.type, plan \}\) \};/u, "the plan facts come from planSteps");
      const cycle = await read("packages/work-loop/src/cycle.mjs");
      assert.match(cycle, /steps: \[\.\.\.facts\.plan\.steps\], caps: \{ \.\.\.facts\.plan\.caps \}/u, "settleStoryCycle's gate decision carries them");
    },
  },
  {
    name: "arch/229 FF-22903: the engine's next step comes from the handed-in steps, and an item with none decides as before",
    run: () => {
      const next = (type, status = "not-started") => ({ state: "ready", ref: "9", type, status });
      assert.equal(decideLoopPhase({ next: next("chore"), cap: 3 }).stop, "unmapped-item-type", "no steps handed in: the old halt");
      const act = (input) => { const decided = decideLoopPhase(input); return [decided.act, decided.ref, decided.phase]; };
      assert.deepEqual(act({ next: next("chore"), cap: 3, steps: ["build", "verify"] }), ["drive", "9", "build"]);
      assert.deepEqual(act({ next: next("chore", "in-progress"), cap: 3, steps: ["build", "verify"], built: true }), ["drive", "9", "verify"]);
      const story = { next: next("story"), cap: 3, tasks: { tasks: [] } };
      assert.deepEqual(decideLoopPhase(story).phase, "refine", "a story with no tasks refines, as today");
      assert.deepEqual(decideLoopPhase({ ...story, steps: ["build", "verify"] }).phase, "build", "unless its plan has no refine");
    },
  },
];
