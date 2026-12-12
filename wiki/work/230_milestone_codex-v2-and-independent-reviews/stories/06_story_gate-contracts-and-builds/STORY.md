---
type: story
number: 06
slug: gate-contracts-and-builds
title: "Refinement pauses before contracts and every build checks the current review"
parent: 230
status: not-started
owner: product-owner
created: 2026-12-12
updated: 2026-12-12
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-003, ADR-004, ADR-005, ADR-006, ADR-007]
depends: [05]
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/RESEARCH.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-001-preserve-the-change-of-each-build, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-003-identify-the-decisions-by-owner-and-content, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-004-pause-refinement-at-a-durable-boundary, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-005-resolve-the-reviewer-once, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-006-give-the-reviewer-a-separate-input-and-a-checked-report, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-007-recover-on-the-owning-item-and-settle-answers-once, packages/work/src/decision-review.mjs, packages/work/src/review-capture.mjs, packages/work-loop/src/decision-review/coordinator.mjs, packages/work-loop/src/decision-review/driver.mjs, packages/contracts/src/decision-record.mjs, packages/contracts/src/work-plan.mjs, packages/execution/src/runtime-selection.mjs, packages/work/src/commands/item-status.mjs, packages/acd/assets/references/decision-review.md, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/ask.mjs, packages/work/src/commands/continue.mjs, packages/work/src/commands/run-start.mjs, packages/work/src/commands/assess.mjs, packages/work/src/plan-gate.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/start.mjs, packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/src/phase-loops.mjs, packages/core/src/application/bindings/commands/continue.mjs, packages/core/src/application/bindings/commands/run-start.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/wave.mjs, packages/core/src/application/assemble.mjs, packages/acd/assets/commands/refine.md, packages/acd/assets/commands/build.md, packages/acd/assets/commands/verify.md, packages/acd/assets/commands/assess.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/v2/commands/build.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/templates/milestone/DECISIONS.md, packages/acd/assets/manifest.json, packages/core/test/prompt-version.suite.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, packages/work-loop/test/work-loop-gate-order.suite.mjs, test/loop/plan/loop-runs-the-plan.test.mjs, test/loop/plan/work-start.test.mjs, test/arch/work/acd-decision-review.test.mjs, test/arch/loop/acd-loop-reads-the-plan.test.mjs, test/bundle/yarn-installation.test.mjs, test/arch/loop/acd-loop-cap-single-home.test.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs]
files: [packages/work/src/commands/continue.mjs, packages/work/src/commands/run-start.mjs, packages/work/src/commands/assess.mjs, packages/work/src/plan-gate.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/start.mjs, packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/src/phase-loops.mjs, packages/core/src/application/bindings/commands/continue.mjs, packages/core/src/application/bindings/commands/run-start.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/wave.mjs, packages/core/src/application/assemble.mjs, packages/acd/assets/commands/refine.md, packages/acd/assets/commands/build.md, packages/acd/assets/commands/verify.md, packages/acd/assets/commands/assess.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/v2/commands/build.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/templates/milestone/DECISIONS.md, packages/acd/assets/manifest.json, packages/core/test/prompt-version.suite.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, packages/work-loop/test/work-loop-gate-order.suite.mjs, test/loop/plan/loop-runs-the-plan.test.mjs, test/loop/plan/work-start.test.mjs, test/arch/work/acd-decision-review.test.mjs, test/arch/loop/acd-loop-reads-the-plan.test.mjs, test/golden/baselines/, test/bundle/yarn-installation.test.mjs, test/arch/loop/acd-loop-cap-single-home.test.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs]
---
# 06 · Refinement pauses before contracts and every build checks the current review

## User story

As an operator starting or resuming a milestone,
I want all routes to contract writing and build to honour the same outstanding decision review,
so that I can stop an expensive cascade before a questionable choice is copied into every story.

## Tasks

To be authored at the story Contract stage.

## Notes

Connect the checkpoint to interactive and driven refine, direct child builds, the loop and wave
dispatch. Include an empty intake plan, a parent reviewed once, a later change and a resume
mid-cascade. Keep both prompt generations aligned, including build purpose, Stage, operator remedy
and skip. Verify updates, no opt-in, no decisions and fresh-process recovery. Prove the full
lifecycle with a live cold reviewer.
