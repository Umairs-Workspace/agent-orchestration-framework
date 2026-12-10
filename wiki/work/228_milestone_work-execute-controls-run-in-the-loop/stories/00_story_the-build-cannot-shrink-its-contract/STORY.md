---
type: story
number: 00
slug: the-build-cannot-shrink-its-contract
title: "A build cannot reach review by shrinking its own contract"
parent: 228
status: not-started
owner: product-owner
created: 2026-12-09
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-001-capture-the-ratchets-base-when-the-build-starts-and-run-the-ratchet-on-the-move-to-review, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/RESEARCH.md, packages/work/src/ratchet.mjs, packages/work/src/lifecycle.mjs, packages/work/src/records.mjs, packages/execution/src/run-transitions.mjs, packages/core/src/application/bindings/commands/ratchet.mjs, packages/core/src/application/bindings/commands/item-status.mjs, packages/acd/assets/loops/build-to-green-watcher.md, test/arch/grade/acd-ratchet-pure-and-discharge-scoped.test.mjs, test/arch/work/acd-status-rollback-bounded.test.mjs]
files: [packages/work/src/commands/ratchet.mjs, packages/work/src/contract-snapshot.mjs, packages/work/src/effects.mjs, packages/work/src/commands/item-status.mjs, packages/acd/assets/commands/continue.md, test/work/gate/work-ratchet.test.mjs, packages/work/test/status-gate.test.mjs, test/work/work-item-status-lifecycle.test.mjs, test/arch/work/acd-in-review-runs-the-ratchet.test.mjs, test/arch/work/index.mjs]
---
# 00 · A build cannot reach review by shrinking its own contract

## User story

As an operator who lets the loop build unattended,
I want a build that deleted or weakened its own scenarios to be stopped before it reaches review,
so that "green" always means the contract I agreed to passed, not a smaller one the build wrote itself.

## Tasks

To be authored at the Contract stage (`aof:refine 228/00`).

## Notes

- The base is a snapshot taken on the story's first `run.started` after its tasks exist and pinned
  under `refs/aof/ratchet/` (ADR-001 §1). The history walk stays as a fallback. Measured at refine:
  the history walk resolves no base for any of the seven recent stories (RESEARCH R1).
- The gate is the `in-progress → in-review` move in the status verb (ADR-001 §3), so interactive
  and looped builds are both covered. In the loop, a refusal is an ordinary red build, bounded by
  `work.loop.buildNoProgressRounds` (ADR-001 §4). Expect no new halt kind and no new knob.
- The snapshot ref is dropped once the story is `done` (ADR-001 Consequences).
- Shares `item-status.mjs` with 01. `aof work next` puts the two in separate waves.
- Outsider check (SPEC): a build that deletes a scenario is caught by the ratchet before the gate.
