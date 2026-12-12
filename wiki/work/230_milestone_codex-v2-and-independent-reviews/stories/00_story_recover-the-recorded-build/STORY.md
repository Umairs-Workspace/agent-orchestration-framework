---
type: story
number: 00
slug: recover-the-recorded-build
title: "A direct code review clears the recorded build"
parent: 230
status: not-started
owner: product-owner
created: 2026-12-12
updated: 2026-12-12
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/RESEARCH.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-001-preserve-the-change-of-each-build, packages/work/src/contract-snapshot.mjs, packages/work/src/testing/record.mjs, packages/work/src/effects.mjs, packages/execution/src/run-transitions.mjs, packages/work-loop/src/child-drive.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/core/src/application/bindings/effects/run-transitions.mjs, test/support/loop/code-review-fixture.mjs, test/arch/work/acd-in-review-runs-the-ratchet.test.mjs, packages/work-loop/test/runtime/phases.suite.mjs, packages/contracts/src/loop-bounds.mjs, packages/work/src/review-capture.mjs, packages/work/src/commands/item-status.mjs, packages/work/src/commands/run-start.mjs, packages/work/src/commands/run-complete.mjs, packages/work/package.json, packages/execution/src/runs.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/review-result.mjs, packages/core/src/application/bindings/commands/item-status.mjs, packages/core/src/application/bindings/commands/run-start.mjs, packages/core/src/application/bindings/commands/run-complete.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/wave.mjs, packages/core/src/application/bindings/run-store.mjs, packages/core/src/application/assemble.mjs, test/arch/testing/acd-test-record-one-writer.test.mjs, test/work/work-item-status-lifecycle.test.mjs, test/loop/review-stays-cold.test.mjs, test/run/run-store-record.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/yarn-installation.test.mjs, packages/execution/test/runs.test.mjs, test/run/run-lifecycle-restart.test.mjs, test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs]
files: [packages/work/src/review-capture.mjs, packages/work/src/commands/item-status.mjs, packages/work/src/commands/run-start.mjs, packages/work/src/commands/run-complete.mjs, packages/work/package.json, packages/execution/src/runs.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/review-result.mjs, packages/core/src/application/bindings/commands/item-status.mjs, packages/core/src/application/bindings/commands/run-start.mjs, packages/core/src/application/bindings/commands/run-complete.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/wave.mjs, packages/core/src/application/bindings/run-store.mjs, packages/core/src/application/assemble.mjs, test/arch/testing/acd-test-record-one-writer.test.mjs, test/work/work-item-status-lifecycle.test.mjs, test/loop/review-stays-cold.test.mjs, test/run/run-store-record.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/yarn-installation.test.mjs, packages/execution/test/runs.test.mjs, test/run/run-lifecycle-restart.test.mjs, test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs]
---
# 00 · A direct code review clears the recorded build

## User story

As an operator retrying acceptance after a missing review,
I want the suggested command to recover exactly what my story built, even after a restart,
so that I can finish that story without rebuilding it or certifying someone else's edits.

## Tasks

To be authored at the story Contract stage.

## Notes

Own capture through acceptance on Claude and Codex. Use the actual printed command in a fresh
process. Include a worktree that has closed, a fix with earlier Blockers, an unavailable capture, a
late verdict and a hand-built story. Keep the original ratchet base separate. Expose the
build-purpose handoff for interactive run-start. Story 06 wires it into both installed prompt
versions.
