---
type: story
number: 03
slug: each-phase-is-credited-to-its-loop
title: "Each loop phase is credited to the loop it runs"
parent: 228
status: not-started
owner: product-owner
created: 2026-12-09
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
adrs: [ADR-004]
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-004-have-each-phase-declare-its-own-loop-and-credit-the-shell-as-their-parent, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/RESEARCH.md, packages/work-loop/src/cycle.mjs, packages/work-graph/src/record-render.mjs, packages/work-graph/src/commands/loop-record.mjs, packages/work-graph/src/registry.mjs, packages/acd/assets/loops/autonomous-cascade.md, packages/acd/assets/loops/build-to-green.md, packages/acd/assets/loops/review-fix-rereview.md, packages/acd/assets/loops/verify-triage-accept.md, packages/work/src/observe.mjs]
files: [packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/engine.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/assemble.mjs, test/loop/loop-command-board-state.test.mjs, test/loop/loop-command-wave.test.mjs, test/loop/loop-record-reaches-the-redrive.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs, packages/work-loop/src/phase-loops.mjs, packages/work-graph/src/record.mjs, packages/work/src/doctor/loop-record.mjs, packages/work-loop/test/runtime/phases.suite.mjs, packages/work-loop/test/work-loop-determinism.suite.mjs, packages/work-loop/test/support/work-loop-story-fixtures.mjs, packages/work-graph/test/loop-record-render.suite.mjs, test/loop/loop-declaration-join.test.mjs, test/loop/loop-record-projection.test.mjs, test/loop/work-loop-declaration.test.mjs, test/arch/loop/fixtures/declaration-shapes.json, test/arch/loop/acd-lane-records-and-the-declaration.test.mjs, test/arch/loop/acd-watcher-counter-resolves.test.mjs, test/arch/mesh/acd-shell-loop-id-is-declared.test.mjs, test/arch/loop/acd-phase-loop-ids-one-home.test.mjs, test/arch/loop/index.mjs]
---
# 03 · Each loop phase is credited to the loop it runs

## User story

As an operator asking what a looped item actually went through,
I want the execution record to name the build, review and verify loops that ran, not only the outer cascade,
so that "declared, never ran" means a control really did not run, and coverage figures describe the loop that ran.

## Tasks

- [ ] [00 · Declare each phase's loop](tasks/00_declare-each-phase-loop.feature)
- [ ] [01 · Credit each inner loop](tasks/01_credit-each-inner-loop.feature)
- [ ] [02 · Keep earlier runs as history](tasks/02_keep-earlier-runs-as-history.feature)

## Notes

- This is the follow-up 102/01 named and left out (RESEARCH R8).
- One phase-to-loop table replaces `SHELL_LOOP_ID`. The declaration appends `parent`, and the
  projection groups by (`loopRunId`, `id`) (ADR-004). `verify` maps to
  `loop:verify-triage-accept`. That inclusion is a refine decision, so call it out at review if it
  is unwanted.
- Earlier runs are history. They keep the `id` they recorded and are credited as they were.
- Outsider check (SPEC): the execution record of a freshly looped item names the build and review
  loops it ran. The verb is `aof work loop-record` until 05 renames it.
