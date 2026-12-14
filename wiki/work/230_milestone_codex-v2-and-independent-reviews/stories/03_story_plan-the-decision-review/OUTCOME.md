# 230/03 · An operator can choose a decision reviewer and resume with the same settings — Outcome

## Delivered

### Decision review in the plan
`aof work assess` adds a budgeted `decision-review` step when the owner has decisions, and a dry start shows its reason, runtime, model and attempts without writing or discovering a live model.

### Choosing the reviewer
`--model decision-review=…`, `--runtime decision-review=…` and the `work.agents.decisionReview` setting resolve one compatible reviewer independently of refine, and `--no-decision-review` is reported as suppression, never as clearance.

### Range and resume behaviour
A one-run reviewer choice applies to every owner in a range, each against its own decisions and attempts. Resume keeps the recorded reviewer, reason and budget and reports the current coverage. An exception or clean result expires once the decision set changes, even if an earlier set is later restored.
