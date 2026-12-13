---
type: story
number: 00
slug: the-plan-is-a-checked-record
title: "An item's plan is a checked record that a mechanical assessment writes"
parent: 229
status: in-review
owner: product-owner
created: 2026-12-11
updated: 2026-12-12
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-002, ADR-008]
depends: []
reads: [wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-001-the-plan-is-a-json-record-at-executionplanjson-and-its-vocabulary-has-one-home-in-aofcontracts, wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-002-assessment-is-mechanical-first-and-a-model-only-adds-steps-each-with-its-reason, wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-008-aof-work-controls-check-validates-every-plan-with-three-control-rules, packages/work-loop/src/engine.mjs, packages/execution/src/runtime-selection.mjs, packages/contracts/src/loop-bounds.mjs, packages/work/src/feature-parse.mjs, packages/work/src/store/work-item-store.mjs, packages/work-graph/src/registry.mjs, packages/core/src/application/bindings/work/loops.mjs, packages/work-graph/src/module-declares.mjs]
files: [packages/contracts/src/work-plan.mjs, packages/contracts/package.json, packages/work/src/plan-store.mjs, packages/work/src/commands/assess.mjs, packages/work/src/commands.mjs, packages/work/package.json, packages/core/src/application/bindings/commands/assess.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/assemble.mjs, packages/core/src/cli.mjs, packages/work-graph/src/checks.mjs, packages/work-graph/src/commands/controls-check.mjs, packages/core/src/application/bindings/commands/controls-check.mjs, packages/work-graph/test/work-loops-checks.suite.mjs, test/loop/work-loops-commands.test.mjs, test/work/plan/work-assess.test.mjs, test/work/plan/index.mjs, test/work/index.mjs, test/fixtures/application/command-inventory.json, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/loop/acd-plan-vocabulary-one-home.test.mjs, test/arch/work/acd-plan-written-only-by-assess.test.mjs, test/arch/loop/index.mjs, test/arch/work/index.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, scripts/workspace-runtime-audit.json]
---
# 00 · An item's plan is a checked record that a mechanical assessment writes

## User story

As an operator about to start work on an item,
I want aof to write down which steps the item will run, and why each one beyond the ordinary loop
is there, from facts it can read without a model,
so that the steps that used to depend on my memory (a security pass, a benchmark) are on record
before anything runs, and a plan that is malformed or unsafe is caught by a check, not by the build.

## Tasks

- [x] [00 · The assessment writes the default plan](tasks/00_the-assessment-writes-the-default-plan.feature)
- [x] [01 · Signals add steps with their reasons](tasks/01_signals-add-steps-with-their-reasons.feature)
- [x] [02 · controls check validates every plan](tasks/02_controls-check-validates-every-plan.feature)

## Notes

- The plan's home, format, vocabulary and default plan are ADR-001. The signal table is ADR-002
  §2. The three control rules are ADR-008.
- This story assesses one item. A range's plan (node kinds, edges, graph impact) is 04's, and the
  judgement half (`--add`, `/aof:assess`) is 01's.
- The default plan is taken from what the loop does today (`decideLoopPhase`, `engine.mjs:1423`),
  not invented. Chores and spikes get `build` and `verify`. Today's loop halts on them, and 02 makes
  it run them.
