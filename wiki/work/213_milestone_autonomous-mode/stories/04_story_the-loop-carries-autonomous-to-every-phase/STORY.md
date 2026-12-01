---
type: story
number: 04
slug: the-loop-carries-autonomous-to-every-phase
title: "The loop carries `--autonomous` to every phase — kept on its declaration so a retry, an answer and a resume keep it, and its sessions stop only when completely blocked"
parent: 213
depends: [00]
status: done
owner: product-owner
created: 2026-11-29
updated: 2026-11-29
adrs: [ADR-004, ADR-005]
reads:
  - wiki/work/213_milestone_autonomous-mode/SPEC.md
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-004
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-005
  - wiki/work/archive/143_milestone_the-loop-starts-from-the-backlog-on-chosen-models/ARCHITECTURE.md#ADR-002
  - wiki/work/archive/143_milestone_the-loop-starts-from-the-backlog-on-chosen-models/stories/01_story_a-whole-item-refine-in-one-drive/RETROSPECTIVE.md
  - packages/contracts/src/loop-bounds.mjs
  - packages/contracts/src/agent-mode.mjs
  - packages/core/src/application/bindings/commands/drive.mjs
  - packages/core/src/application/bindings/commands/loop.mjs
  - packages/core/src/application/bindings/loop/cycle.mjs
  - packages/core/src/application/bindings/loop/child-drive.mjs
  - packages/core/src/application/bindings/loop/wave.mjs
  - test/arch/assignment/acd-worker-driver-no-headless-print.test.mjs
  - test/arch/session/acd-session-driver-single-home.test.mjs
  - test/support/loop/lane-fixture.mjs
  - test/support/source-slice.mjs
  - test/arch/loop/acd-loop-cascade-is-all.test.mjs
files:
  - test/arch/session/acd-session-driver-mesh-blind.test.mjs
  - test/session/agent-session-driver-gate-aim.test.mjs
  - test/arch/assignment/acd-worker-driver-no-headless-print.test.mjs
  - test/loop/loop-fix-transport-shape.test.mjs
  - test/loop/loop-command-probe.test.mjs
  - test/arch/loop/acd-loop-level-l3-gated.test.mjs
  - test/arch/loop/acd-loop-narrates-in-flight.test.mjs
  - packages/work-loop/src/commands/loop.mjs
  - packages/work-loop/src/engine.mjs
  - packages/work-loop/src/cycle.mjs
  - packages/work-loop/src/wave.mjs
  - packages/work-loop/src/commands/drive.mjs
  - packages/work-loop/src/child-drive.mjs
  - packages/execution/src/session-driver.mjs
  - packages/core/src/application/bindings/agent-session-driver.mjs
  - test/fixtures/application/command-inventory.json
  - test/loop/drive-command-phase-drivers.test.mjs
  - test/loop/loop-command-resume.test.mjs
  - test/loop/work-loop-declaration.test.mjs
  - test/arch/loop/fixtures/declaration-shapes.json
  - packages/execution/test/driver.test.mjs
  - test/store/cache-stable-launch.test.mjs
  - test/session/agent-session-driver-door.test.mjs
  - test/loop/loop-autonomous-flag.test.mjs
  - test/loop/index.mjs
  - test/arch/loop/acd-loop-autonomous-off-is-today.test.mjs
  - test/arch/loop/acd-loop-autonomous-single-home.test.mjs
  - test/arch/loop/index.mjs
schema: 1
aofVersion: 0.1.0
---
# 213/04 · The loop carries `--autonomous` to every phase

## User story

As **an operator who starts a loop and walks away**,
I want **`aof work loop --autonomous` to hand that choice to every refine, continue and verify it
drives, keep it on a retry, an answer and a `--resume`, and tell each session to stop only when it
is completely blocked**,
so that **one flag at the start governs the whole run, and a re-drive never quietly falls back to
asking me what it could have settled itself**.

What lands (ADR-005 §1–§5): the loop's flag and its place on the declaration; the resume rule; the
phase command suffix and the child argv; the drive door for the three phases and its refusal for
the other two; the worker's second producer text and the launch's choice of it. FF-21303 and
FF-21304. `/aof:autonomous`'s pass-through is 05's.

## Tasks

- [x] 00 [the loop records the choice on its declaration, and a resume inherits it](tasks/00_the-loop-records-the-choice-and-a-resume-inherits-it.feature)
- [x] 01 [every phase the loop drives is told, on every drive](tasks/01_every-phase-is-told-on-every-drive.feature)
- [x] 02 [an autonomous session stops only when completely blocked](tasks/02_an-autonomous-session-stops-only-when-completely-blocked.feature)
- [x] 03 [without the flag, nothing changes](tasks/03_without-the-flag-nothing-changes.feature)

## Notes

- A `uat-gate` still halts the loop in this story; parking it is 06's.
- The phase commands learn what `--autonomous` means in 03 and 05; until then a session handed the
  flag reads it as text. Build order makes that window a few stories wide, never a release.

### Build and review · 2026-11-29

The first and resumed drives carried the flag. The 1,532-case run cleared the original failures and identified a single additional import from 213/01. A measured import-graph comparison identified the decision reader, now explicitly pinned by FF-5301 alongside its exact closure size. The recorded run passed 8 cases. Validation returned no findings. Doctor reported zero errors and 4 warnings. Solo structural, behavioural and craft review found no blockers.

## Accept decision

**Accepted on 2026-11-29.** The fixture CLI composed an autonomous continue command and refused autonomous repair. Drive and resume cases and both launch controls exercised enabled and ordinary launches. Recorded acceptance runs `20261129T233600550Z-7093d0c204f7-33661`, `20261129T233643426Z-7093d0c204f7-43958`. Scoped validation returned no findings. Doctor reported zero errors and all declared controls resolved.
