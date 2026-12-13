# 229/08 · The loop runs a security review, a benchmark and an approval — Outcome

## Delivered

### The security review step
A story whose plan holds `security-review` is reviewed cold with the security lens alone after its code review, its verdict recorded under `lens: "security"`; a Blocker goes back to build, the fix is reviewed again by every lens, and an incomplete review is never read as clean.

### The benchmark step
A milestone whose plan holds `benchmark` runs the configured `work.benchmark` command once every story is reviewed: exit 0 passes, a non-zero exit or a run past `timeLimitMs` halts the loop `benchmark-failed`, and a plan that needs a benchmark refuses to start in a project with none.

### The approval step
An `approve` step parks the run on an ask that carries the plan's reason, listed with the other open asks; Approve resumes it and is recorded, Reject halts the item `approval-refused`, and `--autonomous` never settles it.

## Gaps

### A security review's own session choice
- **Status:** open
- **Discharge condition:** a plan's `security-review` step runs on its own model, effort and runtime, with a stated precedence over `--model`.
The security review runs on the review phase's session choice; `PLAN_STEP_PHASES` gives the step no phase of its own (229 VERIFICATION F-06).
