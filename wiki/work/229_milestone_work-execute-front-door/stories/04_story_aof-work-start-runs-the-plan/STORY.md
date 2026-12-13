---
type: story
number: 04
slug: aof-work-start-runs-the-plan
title: "aof work start runs a plan, across items as well"
parent: 229
status: in-review
owner: product-owner
created: 2026-12-11
updated: 2026-12-13
schema: 1
aofVersion: 0.1.0
adrs: [ADR-005, ADR-002]
depends: [00, 01, 02]
reads: [wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-005-aof-work-start-assesses-and-runs-a-range-plan-connects-item-runs-through-four-node-kinds, wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-002-assessment-is-mechanical-first-and-a-model-only-adds-steps-each-with-its-reason, packages/contracts/src/work-plan.mjs, packages/work/src/plan-store.mjs, packages/acd/assets/commands/assess.md, packages/work-loop/src/plan-steps.mjs, packages/knowledge/src/graph-impact.mjs, packages/core/src/application/bindings/commands/graph/impact.mjs, packages/work/src/dependencies.mjs, packages/work/src/ready-wave.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/src/stop-request.mjs, packages/execution/src/runtime-selection.mjs]
files: [packages/work-loop/src/commands/start.mjs, packages/work-loop/src/range-plan.mjs, packages/work-loop/src/commands.mjs, packages/work-loop/src/child-drive.mjs, packages/work-loop/src/dispatch.mjs, packages/work-loop/src/stop.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/loop.mjs, packages/execution/src/session-model.mjs, packages/contracts/src/work-plan.mjs, packages/work/src/commands/assess.mjs, packages/work/src/plan-store.mjs, packages/work/src/plan-gate.mjs, packages/core/src/application/bindings/commands/start.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/assemble.mjs, packages/core/src/cli.mjs, test/loop/plan/work-start.test.mjs, test/loop/plan/index.mjs, test/work/plan/work-assess-range.test.mjs, test/work/plan/index.mjs, test/fixtures/application/command-inventory.json, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, docs/acd.md, README.md]
---
# 04 · aof work start runs a plan, across items as well

## User story

As an operator with a milestone, or a run of related items, to deliver,
I want one command that assesses the work, records the plan, and runs it, building independent
items in parallel and waiting on a spike's answer before building what depends on it,
so that `aof work start` is the one way I begin work, and the shape of the work, not my memory,
decides what runs, in what order, and what waits.

## Tasks

- [x] [00 · aof work start runs an item](tasks/00_start-runs-an-item.feature)
- [x] [01 · A range plan follows the coupling](tasks/01_a-range-plan-follows-the-coupling.feature)
- [x] [02 · A spike decides what follows](tasks/02_a-spike-decides-what-follows.feature)
- [x] [03 · A joint gate holds the set](tasks/03_a-joint-gate-holds-the-set.feature)

## Notes

- This is the SPEC's front door and its first outsider check: `aof work start <chore> --dry-run`
  answers "the default plan" without calling a model (ADR-005 §1).
- Parallel items run in worktree lanes, never more at once than the dispatch bound. Unknown
  coupling is drawn sequential, never parallel (ADR-005 §3, §4). The PRD's limit is that
  parallelism helps only work that splits.
- `--hand-off` replaces `aof work loop --hand-off-start`. 05 removes the loop's switch.
- The plan gate (03) learns the joint gate here, because what a joint gate is waits on Q2.
