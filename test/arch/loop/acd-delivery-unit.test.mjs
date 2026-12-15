import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { defaultPlan, executionScopes, addPlanStep, planStep, STEP } from "@aof/contracts/work-plan";
import { admitThroughPlan } from "@aof/work/plan-gate";
import { stripComments } from "../../support/source-slice.mjs";

export const archTests = [
  {
    name: "arch/236 FF-23602 · scheduler and acceptance share the execution scopes of a direct owner",
    async run() {
      for (const file of ["work/src/plan-gate", "work-loop/src/plan-steps"]) {
        const source = stripComments(await readFile(new URL("../../../packages/" + file + ".mjs", import.meta.url), "utf8"));
        assert.match(source, /\bexecutionScopes\(/u, file);
      }
      const item = { ref: "12", type: "milestone" };
      assert.deepEqual(executionScopes(item.type, "spec"), ["story", "item"]);
      assert.deepEqual(executionScopes(item.type, "acceptance-criteria"), ["item"]);
      let plan = defaultPlan({ type: item.type, item: item.ref, delivery: "spec", attempts: 1 });
      for (const name of [STEP.securityReview, STEP.approve]) {
        plan = addPlanStep(plan, planStep(name, { source: "signal", reason: "Policy", attempts: 1 }));
      }
      plan.assessed.revision = "current";
      const build = { runId: "build", state: "done", brief: { deliveryRevision: "previous" } };
      const admit = () => admitThroughPlan(item, { plan: { plan }, runs: [build], build: build.runId });
      assert.throws(admit, /against its current spec/);
      build.brief.deliveryRevision = "current";
      assert.throws(admit, error => {
        assert.equal(error.code, "plan-step-missing");
        assert.deepEqual(error.detail.missing.map(step => step.step), [STEP.securityReview, STEP.approve]);
        return true;
      });
    },
  },
];
