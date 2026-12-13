# 229/03 · Acceptance refuses an item until its required steps have run — Outcome

## Delivered

### The plan gate on done
`aof work status <ref> done` is refused `plan-step-missing` while a step the item's plan requires has no passing record (a clean security-review verdict for the current change, a passing benchmark, an approval answered Approve), naming each step, its reason and the remedy, whichever door built the item; the gate's evidence rules live only in `packages/work/src/plan-gate.mjs` (FF-22904).

### The operator's waiver
`--skip-step <step> --skip-reason "<why>"` accepts an item past a required step it has not run and writes the reason into its record; a skip with no reason, of a step the plan does not require, or of an `approve` (`step-not-skippable`) is refused and accepts nothing.

## Assumptions

- **A readable plan** — a plan file that is not JSON, or whose steps are malformed, refuses acceptance as `plan-unreadable` rather than reading as no plan.

## Gaps

### An item step on a standalone story
- **Status:** open
- **Discharge condition:** the plan gate checks a standalone story's item steps on its own `done`.
A standalone story whose plan holds an item step (a `benchmark` from an `@benchmark` scenario) has it checked on no move.

### A per-story step inherited from the milestone's plan
- **Status:** open
- **Discharge condition:** a story with no plan of its own is checked against its milestone plan's per-story steps.
A story with no plan under a milestone whose plan requires a per-story step is accepted without that step.
