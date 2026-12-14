---
type: story
number: 05
slug: settle-decision-findings
title: "The operator can keep or return each decision and recover after a stop"
parent: 230
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003, ADR-004, ADR-006, ADR-007, ADR-010]
depends: [04]
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/RESEARCH.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-003-identify-the-decisions-by-owner-and-content, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-004-pause-refinement-at-a-durable-boundary, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-006-give-the-reviewer-a-separate-input-and-a-checked-report, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-007-recover-on-the-owning-item-and-settle-answers-once, packages/work/src/decision-review.mjs, packages/work/src/commands/questions.mjs, packages/work-loop/src/decision-review/driver.mjs, packages/work-loop/src/decision-review/report.mjs, packages/work-loop/src/ask-request.mjs, packages/execution/src/run-transitions.mjs, packages/work-loop/src/plan-steps.mjs, packages/contracts/src/work-plan.mjs, packages/work-loop/src/engine.mjs, packages/core/src/application/bindings/loop/ask-request.mjs, packages/work-loop/src/decision-review/coordinator.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/work-loop/src/commands.mjs, packages/work-loop/src/ask.mjs, packages/work-loop/src/cycle.mjs, packages/execution/src/runs.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/ask.mjs, packages/core/src/application/bindings/run-store.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/assemble.mjs, packages/core/src/cli.mjs, test/loop/drive-command-phase-drivers.test.mjs, test/loop/loop-command-resume.test.mjs, packages/work/test/work-questions.suite.mjs, test/arch/loop/acd-loop-ask-single-home.test.mjs, test/fixtures/application/command-inventory.json, test/bundle/yarn-installation.test.mjs, packages/execution/test/runs.test.mjs, packages/contracts/test/commands.test.mjs, packages/work/src/commands/resume.mjs, packages/work/src/plan-store.mjs, packages/core/src/application/bindings/commands/resume.mjs, packages/core/src/application/bindings/commands/start.mjs, packages/work-loop/test/services.test.mjs, packages/work/test/reentry.test.mjs, packages/work/test/run-commands.test.mjs, packages/core/test/application.test.mjs, test/command/command-core-contract.test.mjs, test/command/application-assembly.test.mjs, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs, test/loop/loop-command-stops.test.mjs, test/loop/plan/work-stop-resume.test.mjs, scripts/workspace-runtime-audit.json, packages/execution/src/runtime-selection.mjs, packages/contracts/src/loop-bounds.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/contracts/src/decision-record.mjs, packages/work-loop/test/runtime/phases.suite.mjs, test/arch/loop/acd-loop-ask-waits-in-place.test.mjs, test/arch/loop/acd-loop-ask-reaches-every-face.test.mjs, test/arch/loop/acd-loop-ask-answered-from-discord.test.mjs, test/bundle/core-workspace.test.mjs, test/loop/review-stays-cold.test.mjs, packages/mesh/src/launcher-lock.mjs, packages/work/src/commands/run-retry.mjs, test/loop/loop-command-probe.test.mjs, scripts/workspace-boundaries.mjs, test/run/run-store-record.test.mjs, test/support/read-src-files.mjs, test/support/source-slice.mjs, test/arch/work/acd-decision-review.test.mjs, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-010-match-a-kept-concern-independently-of-its-question, packages/execution/src/claude-trust.mjs, packages/execution/src/session-driver.mjs, packages/work-loop/src/review-result.mjs, packages/execution/src/codex-app-server.mjs, packages/execution/test/codex-app-server.suite.mjs]
files: [packages/work-loop/src/decision-review/coordinator.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/work-loop/src/commands.mjs, packages/work-loop/src/ask.mjs, packages/work-loop/src/cycle.mjs, packages/execution/src/runs.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/loop/cycle.mjs, packages/core/src/application/bindings/loop/ask.mjs, packages/core/src/application/bindings/run-store.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/assemble.mjs, packages/core/src/cli.mjs, test/loop/drive-command-phase-drivers.test.mjs, test/loop/loop-command-resume.test.mjs, packages/work/test/work-questions.suite.mjs, test/arch/loop/acd-loop-ask-single-home.test.mjs, test/fixtures/application/command-inventory.json, test/bundle/yarn-installation.test.mjs, packages/execution/test/runs.test.mjs, packages/contracts/test/commands.test.mjs, packages/work-loop/src/ask-request.mjs, packages/work/src/commands/resume.mjs, packages/work/src/commands/questions.mjs, packages/work/src/plan-store.mjs, packages/work/src/decision-review.mjs, packages/core/src/application/bindings/commands/resume.mjs, packages/core/src/application/bindings/commands/start.mjs, packages/core/src/application/bindings/loop/ask-request.mjs, packages/work-loop/test/services.test.mjs, packages/work/test/reentry.test.mjs, packages/work/test/run-commands.test.mjs, packages/core/test/application.test.mjs, test/command/command-core-contract.test.mjs, test/command/application-assembly.test.mjs, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs, test/loop/loop-command-stops.test.mjs, test/loop/plan/work-stop-resume.test.mjs, scripts/workspace-runtime-audit.json, test/loop/review-stays-cold.test.mjs]
---
# 05 · The operator can keep or return each decision and recover after a stop

## User story

As the operator accountable for a decision,
I want to answer each finding once and see the remaining choices after a restart,
so that I can retain a deliberate trade-off or request a revision without handing that authority to
the reviewer.

## Tasks

- [x] `tasks/00_recover-the-review.feature` — Recover a pending review within its original budget.
- [x] `tasks/01_deliver-one-question.feature` — Route one answer at a time and survive interrupted delivery.
- [x] `tasks/02_resolve-the-findings.feature` — Preserve retained choices and revise only those returned.
- [x] `tasks/03_record-a-scoped-skip.feature` — Record an operator exception for one revision.
- [x] `tasks/04_keep-question-writes-in-the-run-store.feature` — Keep question writes in the run store.
- [x] `tasks/05_retain-the-same-concern.feature` — Retain a reason only for one unambiguous unchanged concern.
- [ ] `tasks/06_retain-reviewed-members.feature` — Keep reviewed choices in scope after relabelling.
- [ ] `tasks/07_reject-mixed-answers.feature` — Refuse conflicting operator actions.
- [ ] `tasks/08_preserve-delivered-answers.feature` — Preserve a delivered answer across a skip request.

## Notes

Own the review-only command, coordinator, checkpoint, question queue, recorded exceptions and
resumption. The reviewer exits before the owner asks. Exercise parked and live questions, an
interrupted delivery, a mixed keep and return, stale answers and the exact operator skip. Prove no
code build starts from this command. Bound retries through the plan.
