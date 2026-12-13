# 229 · aof work start assesses the work and runs the plan it chose — Outcome

## Delivered

### One front door from assessment to acceptance
An item's steps are decided once, on record in its plan (`m229/00`), run by the loop (`m229/02`, `m229/08`) behind `aof work start`, `stop` and `resume` (`m229/04`, `m229/05`), and required again at acceptance whichever door built the item (`m229/03`), so a step the assessment adds cannot be skipped by starting the work another way.

### One vocabulary for the work's lifecycle
`/aof:build` and `/aof:assess` are the commands, `aof:continue`, `aof:autonomous` and `aof:loop-diagram` are gone on every runtime, and every old run record and config key reads through one translation table (`m229/06`, `m229/07`).

## Assumptions

- **Plans are written by the assessment** — the plan store's writer is called only by `aof work assess` (FF-22902); a plan edited by hand is checked by `aof work controls check` and run as its default when invalid.

## Gaps

### A run's steps pinned at its start
- **Status:** open
- **Discharge condition:** a run records each item's steps and caps when it starts and reads them from there on resume.
Steps and budgets are re-read from `plan.json` at every decision (VERIFICATION F-03).

### Per-item session choices in a range
- **Status:** open
- **Discharge condition:** ADR-003 §4 is amended and the declaration carries an execution table per item.
The first plan in stream order sets a step's session choice for every item of that phase (VERIFICATION F-04).
