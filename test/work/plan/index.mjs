// THE WORK/PLAN SUITES — this directory's index, and the ONE place its membership is written down
// (119/03, ADR-010). A new suite here is one import and one spread IN THIS FILE.
//
// milestone 229 / story 00 — an item's plan is a checked record that a mechanical assessment writes:
// `aof work assess` and the plan report of `aof work controls check` (229/ADR-001, ADR-002, ADR-008).
import { workAssessTests } from "./work-assess.test.mjs";
// milestone 229 / story 03 — acceptance refuses an item until the steps its plan requires have a passing record
// (229/ADR-004): the plan gate in `aof work status <ref> done`, and the operator's `--skip-step`.
import { acceptPlanGateTests } from "./accept-plan-gate.test.mjs";
// milestone 229 / story 04 — `aof work assess` over a range: the range plan's nodes from `depends` and graph impact,
// a spike's decision node, and a joint gate (229/ADR-005).
import { workAssessRangeTests } from "./work-assess-range.test.mjs";

export const tests = [
  ...workAssessTests,
  ...workAssessRangeTests,
  ...acceptPlanGateTests,
];
