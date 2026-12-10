---
type: story
number: 00
slug: the-build-cannot-shrink-its-contract
title: "A build cannot reach review by shrinking its own contract"
parent: 228
status: in-review
owner: product-owner
created: 2026-12-09
updated: 2026-12-10
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-001-capture-the-ratchets-base-when-the-build-starts-and-run-the-ratchet-on-the-move-to-review, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/RESEARCH.md, packages/work/src/ratchet.mjs, packages/work/src/lifecycle.mjs, packages/work/src/records.mjs, packages/execution/src/run-transitions.mjs, packages/core/src/application/bindings/commands/ratchet.mjs, packages/core/src/application/bindings/commands/item-status.mjs, packages/acd/assets/loops/build-to-green-watcher.md, test/arch/grade/acd-ratchet-pure-and-discharge-scoped.test.mjs, test/arch/work/acd-status-rollback-bounded.test.mjs]
files: [packages/work/src/commands/ratchet.mjs, packages/work/src/contract-snapshot.mjs, packages/work/src/effects.mjs, packages/work/src/commands/item-status.mjs, packages/core/src/application/bindings/commands/item-status.mjs, packages/work-loop/src/cycle.mjs, test/loop/work-loop-production-review-bound.test.mjs, packages/acd/assets/commands/continue.md, test/work/gate/work-ratchet.test.mjs, packages/work/test/status-gate.test.mjs, test/work/work-item-status-lifecycle.test.mjs, test/arch/work/acd-in-review-runs-the-ratchet.test.mjs, test/arch/work/index.mjs, packages/acd/assets/manifest.json, .agents/skills/aof-continue/SKILL.md, .agents/skills/aof-continue/agents/openai.yaml, .agents/skills/aof-continue/procedure.md, .claude/commands/aof/continue.md, .codex/aof/workflows/workflow-contract.md, .opencode/commands/aof/continue.md, packages/work/package.json, packages/core/src/application/assemble.mjs, packages/core/src/application/bindings/commands/ratchet.mjs, packages/core/src/application/bindings/effects/table.mjs, scripts/workspace-runtime-audit.json, test/bundle/yarn-installation.test.mjs, test/fixtures/application/command-inventory.json, test/arch/testing/acd-source-directory-budget.test.mjs, test/arch/grade/acd-harness-ruling-ledgered.test.mjs, test/grade/harness-ruling-seam.test.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs, test/support/loop/code-review-fixture.mjs, test/support/work/ratchet-fixture.mjs, test/golden/baselines/work-init/default/project/.claude/commands/aof/continue.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/continue.md.golden, packages/acd/assets/v2/commands/continue.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/variants/codex/workflow.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, test/golden/baselines/work-init/default/project/.agents/skills/aof-continue/procedure.md.golden, test/notify/notify-channels.test.mjs]
---
# 00 · A build cannot reach review by shrinking its own contract

## User story

As an operator who lets the loop build unattended,
I want a build that deleted or weakened its own scenarios to be stopped before it reaches review,
so that "green" always means the contract I agreed to passed, not a smaller one the build wrote itself.

## Tasks

- [x] [00 · Capture the contract base when the build starts](tasks/00_capture-the-contract-base-when-the-build-starts.feature)
- [x] [01 · Refuse review on a shrunk contract](tasks/01_refuse-review-on-a-shrunk-contract.feature)
- [x] [02 · Send a refused review back to the build](tasks/02_send-a-refused-review-back-to-the-build.feature)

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

## Ratchet base supplied

- 2026-12-10 · base aa7aa3bf527806d4653c0559d813bbd6237f93d9 (supplied as aa7aa3bf527806d4653c0559d813bbd6237f93d9) · Run 20261210T121651210Z-0000 was minted before this story's own snapshot reactor existed, so no snapshot is pinned. aa7aa3bf is the HEAD the build started from. The task features were uncommitted refine output, last modified at or before 11:55, before the 12:16 mint, and unchanged by the build.
