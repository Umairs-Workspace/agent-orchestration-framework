---
type: story
number: 03
slug: plan-the-decision-review
title: "An operator can choose a decision reviewer and resume with the same settings"
parent: 230
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
adrs: [ADR-004, ADR-005]
depends: [01, 02]
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/RESEARCH.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-004-pause-refinement-at-a-durable-boundary, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-005-resolve-the-reviewer-once, packages/work/src/decision-review.mjs, packages/contracts/src/agent-mode.mjs, packages/execution/src/runtime-session.mjs, packages/work-graph/src/commands/controls-check.mjs, packages/core/src/work/bundle.mjs, packages/work-loop/src/phase-loops.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/contracts/src/work-plan.mjs, packages/contracts/src/loop-bounds.mjs, packages/contracts/src/local-config.mjs, packages/work/src/commands/assess.mjs, packages/work/src/plan-store.mjs, packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/commands/start.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/cycle.mjs, packages/execution/src/runs.mjs, test/support/runtime-loop/fixture.mjs, packages/execution/test/session-model.suite.mjs, test/loop/loop-command-refusals.test.mjs, test/loop/plan/work-stop-resume.test.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/argv.mjs, packages/execution/src/runtime-selection.mjs, packages/execution/src/session-model.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/commands/start.mjs, packages/core/src/application/bindings/commands/assess.mjs, packages/work-graph/src/checks.mjs, schemas/aof.schema.json, packages/execution/test/runtime-selection.suite.mjs, packages/work-graph/test/work-loops-checks.suite.mjs, test/work/plan/work-assess.test.mjs, test/loop/plan/loop-runs-the-plan.test.mjs, test/loop/plan/work-start.test.mjs, test/loop/work-loop-declaration.test.mjs, test/arch/session/acd-runtime-choice-owner.test.mjs, test/arch/loop/acd-plan-vocabulary-one-home.test.mjs, scripts/workspace-runtime-audit.json, test/command/config-inspect.test.mjs, test/loop/loop-bounds.test.mjs, packages/core/src/cli.mjs, packages/core/src/application/assemble.mjs, test/bundle/yarn-installation.test.mjs, packages/work/package.json, packages/core/src/application/bindings/run-store.mjs, test/loop/loop-command-probe.test.mjs, test/arch/loop/acd-loop-level-l3-gated.test.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs, test/loop/plan/continue-is-build.test.mjs, test/fixtures/application/command-inventory.json, test/arch/session/acd-session-driver-mesh-blind.test.mjs, test/command/application-assembly.test.mjs, test/arch/loop/acd-no-uncapped-framework-loop.test.mjs, test/arch/loop/acd-day-one-audit-complete.test.mjs, packages/work-graph/src/registry.mjs, packages/acd/assets/controls/run-resilience.md, .aof/templates/work/milestone/DECISIONS.md, packages/core/src/application/bindings/commands/drive.mjs, packages/work/src/review-capture.mjs, packages/core/src/application/bindings/work/loops.mjs, packages/work-graph/src/module-declares.mjs, packages/execution/test/conversation-session.suite.mjs, packages/core/src/application/bindings/commands/item-status.mjs, test/loop/loop-command-stops.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs, scripts/workspace-boundaries.mjs, test/bundle/core-workspace.test.mjs]
files: [packages/contracts/src/work-plan.mjs, packages/contracts/src/loop-bounds.mjs, packages/contracts/src/local-config.mjs, packages/work/src/commands/assess.mjs, packages/work/src/plan-store.mjs, packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/commands/start.mjs, packages/work-loop/src/commands/loop.mjs, packages/execution/test/session-model.suite.mjs, test/loop/loop-command-refusals.test.mjs, test/loop/plan/work-stop-resume.test.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/argv.mjs, packages/execution/src/runtime-selection.mjs, packages/execution/src/session-model.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/commands/start.mjs, packages/core/src/application/bindings/commands/assess.mjs, packages/work-graph/src/checks.mjs, schemas/aof.schema.json, packages/execution/test/runtime-selection.suite.mjs, packages/work-graph/test/work-loops-checks.suite.mjs, test/work/plan/work-assess.test.mjs, test/loop/plan/loop-runs-the-plan.test.mjs, test/loop/plan/work-start.test.mjs, test/loop/work-loop-declaration.test.mjs, test/arch/session/acd-runtime-choice-owner.test.mjs, test/arch/loop/acd-plan-vocabulary-one-home.test.mjs, scripts/workspace-runtime-audit.json, test/command/config-inspect.test.mjs, test/loop/loop-bounds.test.mjs, packages/core/src/cli.mjs, packages/core/src/application/assemble.mjs, test/bundle/yarn-installation.test.mjs, test/arch/loop/acd-loop-level-l3-gated.test.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs, test/loop/loop-command-probe.test.mjs, test/loop/plan/continue-is-build.test.mjs, test/fixtures/application/command-inventory.json, test/arch/session/acd-session-driver-mesh-blind.test.mjs, packages/core/src/application/bindings/run-store.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/work-loop/src/commands/runtime-assets.mjs, test/loop/loop-command-stops.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs]
---
# 03 · An operator can choose a decision reviewer and resume with the same settings

## User story

As an operator planning a mixed-runtime run,
I want decision review to appear in the plan with its reason, model, runtime and budget,
so that I can choose an independent reader and predict the cost before committing to a run.

## Tasks

- [x] `tasks/00_assess-the-owner.feature` — Add a budgeted review when the owner has decisions.
- [x] `tasks/01_preview-and-suppress.feature` — Show the obligation and distinguish suppression from clearance.
- [x] `tasks/02_select-the-reviewer.feature` — Resolve compatible choices across runtimes.
- [x] `tasks/03_resume-the-choice.feature` — Keep the recorded reviewer, reason and attempts on resume.
- [x] `tasks/04_guard-range-owners.feature` — Apply the one-run reviewer to every owner in scope.
- [x] `tasks/05_expire-old-exceptions.feature` — Expire an exception after a different revision.
- [x] `tasks/06_refresh-resume-evidence.feature` — Show current coverage on resume.

## Notes

Extend 229's assessment, plan, controls and execution choice paths. Include dry runs, no saved
plan, decisions that appear only at Decide, conflicting flags, suppression and historical
declarations. A model override must be valid on the chosen runtime. Keep the choice and its resume
rule in the same resolver.
