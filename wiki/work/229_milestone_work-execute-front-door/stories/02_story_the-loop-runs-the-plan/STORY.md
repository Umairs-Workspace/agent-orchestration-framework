---
type: story
number: 02
slug: the-loop-runs-the-plan
title: "The loop runs an item's steps from its plan"
parent: 229
status: in-review
owner: product-owner
created: 2026-12-11
updated: 2026-12-12
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003, ADR-001]
depends: [00]
reads: [wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-003-the-loop-reads-its-step-list-from-the-plan-code-review-becomes-the-first-step-expressed-this-way, wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-001-the-plan-is-a-json-record-at-executionplanjson-and-its-vocabulary-has-one-home-in-aofcontracts, wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md, wiki/work/222_milestone_independent-code-review-phase/DECISIONS.md, packages/contracts/src/work-plan.mjs, packages/work/src/plan-store.mjs, packages/contracts/src/loop-bounds.mjs, packages/work-loop/src/phase-loops.mjs, packages/work-loop/src/stop.mjs, packages/core/src/application/bindings/commands/loop.mjs]
files: [packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/execution/src/runtime-selection.mjs, packages/execution/src/session-model.mjs, test/loop/plan/loop-runs-the-plan.test.mjs, test/loop/plan/index.mjs, test/loop/index.mjs, test/loop/loop-command-probe.test.mjs, test/loop/loop-command-refusals.test.mjs, test/loop/work-loop-declaration.test.mjs, packages/work-loop/test/work-loop-gate-order.suite.mjs, packages/work-loop/test/runtime/phases.suite.mjs, test/support/loop/code-review-fixture.mjs, test/arch/loop/acd-loop-reads-the-plan.test.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs, test/arch/loop/acd-loop-cap-single-home.test.mjs, test/arch/session/acd-runtime-choice-owner.test.mjs, test/arch/loop/index.mjs, test/fixtures/application/command-inventory.json, test/arch/testing/acd-source-directory-budget.test.mjs]
---
# 02 · The loop runs an item's steps from its plan

## User story

As an operator who leaves the loop to build unattended,
I want `aof work loop` to take each item's steps, and each step's model and budget, from the item's
plan, and to run a chore or a spike as well,
so that the plan the assessment recorded is what actually runs, and an item with no plan still runs
exactly as it does today.

## Tasks

- [x] [00 · The loop takes its steps from the plan](tasks/00_the-loop-takes-its-steps-from-the-plan.feature)
- [x] [01 · A step runs on its own model and budget](tasks/01_a-step-runs-on-its-own-model-and-budget.feature)

## Notes

- Within an item the plan modifies the loop and does not replace it (ADR-003). With no plan, a
  milestone or story runs exactly today's sequence. That is the first rule, and every existing
  loop suite is its regression.
- Code review is the first step expressed this way: its config and flags act on the step
  (ADR-003 §3). Its gate, lifecycle and resume keep 222's records (222/D1, D2).
- A chore and a spike run `build` and `verify` on the item itself, which replaces today's
  `unmapped-item-type` halt. 04's spike → decision path needs the loop to run a spike.
- The three new steps (`security-review`, `benchmark`, `approve`) are 08's. This story makes the
  loop read the plan, and 08 gives it the new steps to run.
- 222/00 R2, a near-miss, applies: a step's model override resolves in `runtime-selection.mjs`,
  never in the loop.
