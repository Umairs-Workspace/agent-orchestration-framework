---
type: story
number: 05
slug: settle-decision-findings
title: "The operator can keep or return each decision and recover after a stop"
parent: 230
status: not-started
owner: product-owner
created: 2026-12-12
updated: 2026-12-12
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003, ADR-004, ADR-006, ADR-007]
depends: [04]
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/RESEARCH.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-003-identify-the-decisions-by-owner-and-content, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-004-pause-refinement-at-a-durable-boundary, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-006-give-the-reviewer-a-separate-input-and-a-checked-report, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-007-recover-on-the-owning-item-and-settle-answers-once, packages/work/src/decision-review.mjs, packages/work/src/commands/questions.mjs, packages/work-loop/src/decision-review/driver.mjs, packages/work-loop/src/decision-review/report.mjs, packages/work-loop/src/ask-request.mjs, packages/execution/src/run-transitions.mjs, packages/work-loop/src/plan-steps.mjs, packages/contracts/src/work-plan.mjs, packages/work-loop/src/engine.mjs, packages/core/src/application/bindings/loop/ask-request.mjs, packages/work-loop/src/decision-review/coordinator.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/resume.mjs, packages/work-loop/src/commands.mjs, packages/work-loop/src/ask.mjs, packages/work-loop/src/cycle.mjs, packages/execution/src/runs.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/ask.mjs, packages/core/src/application/bindings/run-store.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/assemble.mjs, packages/core/src/cli.mjs, test/loop/drive-command-phase-drivers.test.mjs, test/loop/loop-command-resume.test.mjs, packages/work/test/work-questions.suite.mjs, test/arch/loop/acd-loop-ask-single-home.test.mjs, test/fixtures/application/command-inventory.json, test/bundle/yarn-installation.test.mjs, packages/execution/test/runs.test.mjs, packages/contracts/test/commands.test.mjs]
files: [packages/work-loop/src/decision-review/coordinator.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/resume.mjs, packages/work-loop/src/commands.mjs, packages/work-loop/src/ask.mjs, packages/work-loop/src/cycle.mjs, packages/execution/src/runs.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/ask.mjs, packages/core/src/application/bindings/run-store.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/assemble.mjs, packages/core/src/cli.mjs, test/loop/drive-command-phase-drivers.test.mjs, test/loop/loop-command-resume.test.mjs, packages/work/test/work-questions.suite.mjs, test/arch/loop/acd-loop-ask-single-home.test.mjs, test/fixtures/application/command-inventory.json, test/bundle/yarn-installation.test.mjs, packages/execution/test/runs.test.mjs, packages/contracts/test/commands.test.mjs, packages/work-loop/src/ask-request.mjs]
---
# 05 · The operator can keep or return each decision and recover after a stop

## User story

As the operator accountable for a decision,
I want to answer each finding once and see the remaining choices after a restart,
so that I can retain a deliberate trade-off or request a revision without handing that authority to
the reviewer.

## Tasks

To be authored at the story Contract stage.

## Notes

Own the review-only command, coordinator, checkpoint, question queue, recorded exceptions and
resumption. The reviewer exits before the owner asks. Exercise parked and live questions, an
interrupted delivery, a mixed keep and return, stale answers and the exact operator skip. Prove no
code build starts from this command. Bound retries through the plan.
