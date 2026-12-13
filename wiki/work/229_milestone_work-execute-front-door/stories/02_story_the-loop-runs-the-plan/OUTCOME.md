# 229/02 · The loop runs an item's steps from its plan — Outcome

## Delivered

### The loop takes its steps from the plan
`aof work loop` asks `planSteps` for each offered item, so a plan without `refine` builds at once, a chore or a spike with a plan runs its build and verify, and code review is owed on a story whose plan holds `code-review`; an item with no plan runs exactly the loop it ran before (FF-22903).

### A step's own session and budget
A plan step's model, effort and runtime are laid over the run's flags for that phase, and its `budget.attempts` is the item's ceiling for that step in the walk, the wave's lanes and re-entry.

## Assumptions

- **A valid plan** — a plan `validatePlan` rejects runs the item's default plan, and an unreadable plan stops the loop.

## Gaps

### Steps and budgets pinned for the run
- **Status:** open
- **Discharge condition:** a run records each in-scope item's steps and caps at start and reads them from there on resume.
A run re-reads each item's steps and budgets from `plan.json` at every decision; only the session choices are pinned (229 VERIFICATION F-03).

### Per-item session choices in a multi-item scope
- **Status:** open
- **Discharge condition:** ADR-003 §4 is amended and the declaration carries an execution table per item.
In a milestone or a range, the first plan in stream order that gives a step a model sets it for every item's session of that phase (229 VERIFICATION F-04).
