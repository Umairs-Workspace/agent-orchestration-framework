---
doc: state
---
# 224 · A duplicate workspace id can be moved onto the canonical one — State

## Progress

- Framed 2026-10-30 at 175's verify, as TECH_DEBT item 4's part E.
- Refined 2026-12-07 (`aof:refine 224 --all`, solo). ADR-001 to ADR-007, three fitness functions,
  and four stories, every one with its contract authored. The operator answered 224/01 Q1 (the
  newer row wins, and a tie goes to the canonical id) and Q2 (event ids and run records stay as
  history). ADR-003 and ADR-007 are accepted on those answers.

## Notes & decisions in flight

- The 2026-10-30 map of what a rekey must touch was re-read on 2026-12-07, and it was short.
  ADR-001 adds the places it missed:
  - the `loop-stops`, `loop-resumes` and `loop-starts` records (the start request's FILE NAME
    carries the id);
  - the managed checkouts, `checkouts/<id>`;
  - the journal's collapse key, `ws:<id>`.
  It also records that `global_assignment_directives` has no workspace column: it is keyed by
  assignment id and follows its assignment.
- Default decisions taken in this refine (technical, each recorded in an ADR):
  - an active assignment, or a pending recovery push or resync request, under the old id blocks
    the apply (ADR-004);
  - the apply holds the node's launcher lock, so it refuses while the desktop app runs. The
    preview takes no lock (ADR-005);
  - each node is rekeyed on its own, the workers before the control, and nothing is sent over
    the wire (ADR-005);
  - a checkout held under both ids blocks the apply, and no checkout is ever deleted (ADR-006);
  - a path-derived workspace gains a pin (ADR-006);
  - an unknown `--to` is shown in the preview rather than refused (ADR-002);
  - the move's record is kept at `<meshRoot>/rekeys/<from>--<to>.json` (ADR-002);
  - `prune-projection.mjs` reads the register and stays the delete tool (224/00).
- The collision rule lives in the register (`collisionWinner`), so 01 and 02 do not import each
  other. They share only `packages/mesh/package.json`, so the wave may run them one after the
  other.
- `aof graph build .` ran at 20:20 UTC on 2026-12-07 with no egress, and the boundaries cite its
  impact answers (ARCHITECTURE.md, Story boundaries).

## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green (FF-22401, FF-22402, FF-22403), each with a red probe
- [ ] `@manual` signed off: a real duplicate rekeyed on the Windows control node and on a worker (224/03 task 02)
