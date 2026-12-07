---
type: story
number: 02
slug: review-before-verify
title: "Require a clean independent pass before verify"
parent: 222
depends: [00, 01]
status: done
adrs: [ADR-002, ADR-003]
owner: product-owner
created: 2026-12-06
updated: 2026-12-07
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md#ADR-002, wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md#ADR-003, wiki/work/222_milestone_independent-code-review-phase/RESEARCH.md, packages/work-loop/src/review-result.mjs, packages/execution/src/runtime-selection.mjs, packages/contracts/src/loop-bounds.mjs, packages/acd/assets/commands/review.md, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/child-drive.mjs, packages/work-loop/src/drive-status.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/wave.mjs, packages/execution/src/runs.mjs, packages/acd/assets/commands/continue.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/manifest.json, packages/acd/assets/loops/review-fix-rereview.md, packages/work-loop/test/work-loop-review-bound.suite.mjs, test/loop/work-loop-production-review-bound.test.mjs, test/loop/loop-command-resume.test.mjs, test/loop/warm-fix-loop.test.mjs, test/loop/loop-autonomous-uat-parks.test.mjs, test/arch/loop/acd-loop-cap-single-home.test.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, test/golden/work-update.test.mjs, README.md, packages/work-loop/test/services.test.mjs]
files: [packages/work-loop/src/engine.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/child-drive.mjs, packages/work-loop/src/drive-status.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/wave.mjs, packages/execution/src/runs.mjs, packages/acd/assets/commands/continue.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/manifest.json, packages/acd/assets/loops/review-fix-rereview.md, .aof/loops/review-fix-rereview.md, .claude/commands/aof/continue.md, .agents/skills/aof-continue/procedure.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, packages/work-loop/test/work-loop-review-bound.suite.mjs, test/loop/work-loop-production-review-bound.test.mjs, test/loop/loop-command-resume.test.mjs, test/loop/warm-fix-loop.test.mjs, test/loop/loop-autonomous-uat-parks.test.mjs, test/arch/loop/acd-loop-cap-single-home.test.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, test/golden/work-update.test.mjs, README.md, packages/work-loop/test/services.test.mjs, .opencode/commands/aof/continue.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-continue/procedure.md.golden, test/golden/baselines/work-init/default/project/.aof/loops/review-fix-rereview.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/continue.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/continue.md.golden, .agents/skills/aof-continue/SKILL.md, .agents/skills/aof-continue/agents/openai.yaml, .codex/aof/workflows/workflow-contract.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-continue/SKILL.md.golden, packages/work/src/effects.mjs, packages/core/src/application/bindings/loop/child-drive.mjs, test/support/loop/code-review-fixture.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs, test/arch/loop/acd-loop-autonomous-single-home.test.mjs, test/arch/testing/acd-test-record-one-writer.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, packages/execution/src/codex-app-server.mjs, test/loop/review-stays-cold.test.mjs, packages/work-loop/src/review-result.mjs]
---
# 02 · Require a clean independent pass before verify

## User story

As the loop operator, I want independent review to finish before verify can receive a story, so that reproduced defects go back to their maker and restarting the loop preserves its review budget.

## Tasks

- [x] [Review each loop-built story before promotion](tasks/00_order.feature)
- [x] [Return reproduced Blockers to continue within the existing bounds](tasks/01_bounded-fixes.feature)
- [x] [Recover the precise review or fix still owed](tasks/02_recovery.feature)
- [x] [Deliver the phase through normal work update](tasks/03_delivery.feature)
- [x] [Send a Codex code review its pass once](tasks/04_codex-review-input.feature)
- [x] [Name the whole change a review must echo](tasks/05_review-identity.feature)
