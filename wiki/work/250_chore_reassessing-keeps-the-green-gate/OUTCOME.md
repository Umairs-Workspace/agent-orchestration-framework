# 250 · Outcome

## Delivered

### A green regression gate survives a records-only reassessment
Milestone acceptance keeps a green gate when the only change to `execution/plan.json` is the plan's stage, judgement, ADR ids, security flag, date or revision. A changed step or delivery, or an edit to `ARCHITECTURE.md` or `SECURITY.md`, is still refused with `regression-gate-stale`.

### The regression gate refuses an out-of-date plan before it launches
With `work.regressionPreflight` on, `aof work regression-gate` refuses a milestone whose plan is missing or was assessed against an earlier delivery contract, with `regression-gate-plan-stale`. It launches and records nothing. A `--resume` skips this check, and the verify instructions reassess before the preflight suites.
