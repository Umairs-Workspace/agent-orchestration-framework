---
type: chore
number: 250
slug: reassessing-keeps-the-green-gate
title: "Reassessing a milestone no longer wastes its green gate"
status: in-progress
owner: developer
created: 2026-12-23
updated: 2026-12-23
depends: []
schema: 1
aofVersion: 0.1.0
---
# 250 · Reassessing a milestone no longer wastes its green gate

## Intent

With `work.regressionPreflight` on, a milestone could pass its full regression gate and still be refused.
Acceptance asked for a reassessment, and the reassessment rewrote `execution/plan.json`, which made the
gate stale. Keep the gate when only the plan's own records moved, and stop a gate from starting on an
out-of-date plan.

## Definition of Done

- [x] After a green gate, a reassessment that changes only the plan's stage, judgement, ADR ids, security
      flag, date or revision leaves the gate valid, and acceptance succeeds.
- [x] A changed step, a changed delivery, or an edit to `ARCHITECTURE.md` after the gate is still refused
      with `regression-gate-stale`.
- [x] With `work.regressionPreflight` on, the gate refuses a missing or out-of-date plan with
      `regression-gate-plan-stale`. It launches and records nothing.
- [x] The verify instructions reassess before the preflight suites, in every rendered copy.
- [x] The affected suites pass, apart from failures already present at `81bea051`.
- [x] `aof work validate` passes for this chore.

## Notes

Delivered in `084044c3`, whose message names 239/04, the story that introduced the preflight and the stale
check. This chore was added afterwards to track it.

The plan's ADR ids and security flag are copies. The gate compares `ARCHITECTURE.md` and `SECURITY.md`
directly, so ignoring the copies hides no change.

A gate resumed with `--resume` skips the plan check on purpose: reassessing changes the tree, which would
make the resume impossible.

A plan that gains a step or its first `delivery` value during a late reassessment still makes the gate
stale. The early refusal stops new gates reaching that point. A milestone already there needs a new gate
run or `--gate-override`.

Checks on 2026-12-23: the suites that reach the changed modules and the instruction text pass, except the
`b01-b04` case in `test/loop/autonomous-shell-out-prompt.test.mjs`, which fails the same way on a clean
copy of `81bea051`. The full regression gate was not run.
