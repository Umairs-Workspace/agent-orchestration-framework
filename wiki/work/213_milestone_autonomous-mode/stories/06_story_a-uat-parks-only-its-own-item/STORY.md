---
type: story
number: 06
slug: a-uat-parks-only-its-own-item
title: "A `@uat` parks only its own item — an autonomous loop sets a `@uat` item, or one whose session is blocked, aside, drives the rest of its range, and ends with one stop naming every item waiting for a person"
parent: 213
depends: [04]
status: done
owner: product-owner
created: 2026-11-29
updated: 2026-11-29
adrs: [ADR-006]
reads:
  - wiki/work/213_milestone_autonomous-mode/SPEC.md
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-005
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-006
  - wiki/work/181_story_unattended-loops-survive-declines/STORY.md
  - packages/work-loop/src/engine.mjs
  - packages/work-loop/src/stop.mjs
  - packages/core/src/application/bindings/commands/loop.mjs
  - packages/core/src/application/bindings/loop/cycle.mjs
  - packages/core/src/application/bindings/loop/wave.mjs
  - packages/work-loop/test/work-loop-stop-set.suite.mjs
  - test/support/loop/lane-fixture.mjs
  - test/loop/loop-autonomous-flag.test.mjs
files:
  - test/loop/loop-command-wave.test.mjs
  - test/arch/loop/acd-cap-exhaustion-returns-to-the-plan.test.mjs
  - test/arch/loop/acd-loop-narrates-in-flight.test.mjs
  - test/loop/autonomous-shell-out-prompt.test.mjs
  - packages/work-loop/src/commands/loop.mjs
  - packages/work-loop/src/cycle.mjs
  - packages/work-loop/src/wave.mjs
  - packages/work-loop/src/ask.mjs
  - test/arch/loop/acd-loop-ask-waits-in-place.test.mjs
  - test/loop/loop-command-stops.test.mjs
  - test/loop/loop-autonomous-uat-parks.test.mjs
  - test/loop/index.mjs
schema: 1
aofVersion: 0.1.0
---
# 213/06 · A `@uat` parks only its own item

## User story

As **an operator who leaves an autonomous loop running over a range**,
I want **a story or session that needs my `@uat` sign-off to wait on its own while the loop drives
everything else it can, and the loop to end once, naming every item waiting for me**,
so that **one human acceptance no longer stalls a whole range overnight, and I come back to one
list of sign-offs rather than a loop halted at the first**.

What lands (ADR-006): under an autonomous declaration, the shell turns a `uat-gate` into a park
(the walk's `setAside`), and parks a blocked session's question at once instead of waiting in place
(213/06 Q1). It goes on, and ends with one stop listing every parked item. No new stop, no new
record, and a loop without the flag halts and waits exactly as today.

## Tasks

- [x] 00 [a `@uat` parks only its own item under the flag](tasks/00_a-uat-parks-only-its-own-item-under-the-flag.feature)
- [x] 01 [a blocked session's question parks its item too](tasks/01_a-blocked-question-parks-its-item-too.feature)
- [x] 02 [the loop ends once, and a resume picks up what still waits](tasks/02_the-loop-ends-once-and-a-resume-picks-up.feature)

## Notes

- The engine's decisions do not change; the park is the shell's (ADR-006 §2).
- `--resume` re-offers a parked item; it parks again until `aof:verify` records the sign-off.

### Build and review · 2026-11-29

Both scheduling modes drove independent work past sign-offs and open questions. A late answer resumed the same run. Parking a UAT session changed no files or runs. An unrelated cap kept its own reason. The final CLI suite passed all 42 cases, including the source-local wrapper and final report, in record `20261129T225139046Z-17bcb53bf2ae-4539`. The story and architecture record is `20261129T225021941Z-17bcb53bf2ae-4641`. The recorded run passed 35 cases. Validation returned no findings. Doctor reported zero errors and 4 warnings. Solo structural, behavioural and craft review found no blockers.

## Accept decision

**Accepted on 2026-11-29.** Both scheduling modes parked sign-offs, preserved the reason for a separate cap, left UAT sessions untouched and resumed the original run after an answer. Recorded acceptance runs `20261129T233600550Z-7093d0c204f7-33661`. Scoped validation returned no findings. Doctor reported zero errors and all declared controls resolved.
