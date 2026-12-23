// THE LOOP/PLAN SUITES — this directory's index, and the ONE place its membership is written down
// (119/03, ADR-010). A new suite here is one import and one spread IN THIS FILE.
//
// milestone 229 / story 02 — the loop runs an item's steps from its plan (229/ADR-003).
import { loopRunsThePlanTests } from "./loop-runs-the-plan.test.mjs";
// milestone 229 / story 08 — the loop runs a security review, a benchmark and an approval (229/ADR-003 §2).
import { loopRunsTheNewStepsTests } from "./loop-runs-the-new-steps.test.mjs";
// milestone 229 / story 04 — `aof work start` assesses and runs a plan, a range's too (229/ADR-005).
import { workStartTests } from "./work-start.test.mjs";
// milestone 229 / story 05 — `aof work stop`, `aof work resume` and `aof work run-retry` (229/ADR-006).
import { workStopResumeTests } from "./work-stop-resume.test.mjs";
// milestone 229 / story 06 — the step is `build` wherever a person types or reads it; an old run record reads as build (229/ADR-007).
import { continueIsBuildTests } from "./continue-is-build.test.mjs";
// milestone 229 / story 07 — `aof:autonomous` is gone: its cascade, ceiling key and assignment phase are renamed (229/ADR-007 §2).
import { autonomousIsGoneTests } from "./autonomous-is-gone.test.mjs";
// story 248 — the loop builds a standalone item, and never says done while an item in its scope is not.
import { loopStandaloneItemTests } from "./loop-standalone-item.test.mjs";

export const tests = [
  ...loopRunsThePlanTests,
  ...loopRunsTheNewStepsTests,
  ...workStartTests,
  ...workStopResumeTests,
  ...continueIsBuildTests,
  ...autonomousIsGoneTests,
  ...loopStandaloneItemTests,
];
