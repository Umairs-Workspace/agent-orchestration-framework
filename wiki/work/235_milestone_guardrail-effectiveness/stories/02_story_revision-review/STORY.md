---
type: story
number: 02
slug: revision-review
title: "Compare, narrow and retire a guardrail"
parent: 235
status: not-started
owner: product-owner
created: 2026-12-17
updated: 2026-12-17
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
depends: [235/01]
reads: [wiki/work/235_milestone_guardrail-effectiveness/ARCHITECTURE.md#ADR-003, wiki/work/235_milestone_guardrail-effectiveness/SPEC.md, wiki/work/235_milestone_guardrail-effectiveness/SECURITY.md, wiki/work/235_milestone_guardrail-effectiveness/DECISIONS.md, wiki/work/TESTING.md, wiki/guardrails.md, wiki/decision-challenges.md, packages/work/src/discovery.mjs, packages/work/src/memory-vocabulary.mjs, packages/work/src/decision-challenges.mjs, packages/work/src/commands/test.mjs, packages/work/src/guardrails/brief.mjs, packages/work/src/guardrails/evidence.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/guardrails/evaluation.mjs, packages/work/src/guardrails/history.mjs, test/command/application-assembly.test.mjs, test/support/archive-guidance.mjs, packages/core/src/render-plan.mjs, packages/core/src/guidance-rules.mjs, packages/core/src/application/bindings/commands/test.mjs, packages/core/src/commands/advise.mjs, packages/execution/src/model-ask.mjs, test/arch/memory/acd-recall-pick-single-home.test.mjs, test/arch/memory/acd-recall-pick-is-injected.test.mjs, test/arch/work/acd-guardrail-permission.test.mjs, test/arch/memory/acd-recall-pick-launch.test.mjs, test/arch/work/acd-guidance-approval.test.mjs, packages/work/src/guardrails/index.mjs, test/fixtures/application/command-inventory.json, packages/work/test/guardrails.suite.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, packages/work/src/guardrails/effectiveness/health.mjs, packages/core/src/application/bindings/commands/work/memory.mjs, packages/knowledge/src/memory.mjs, packages/knowledge/src/memory/recall-pick.mjs, packages/knowledge/test/memory-recall-pick.suite.mjs, test/bundle/guidance-rules.test.mjs, test/memory/recall-pick-model.test.mjs, packages/work/src/guardrails/effectiveness/replay.mjs, packages/work/src/guardrails/effectiveness/decisions.mjs, packages/work/src/guardrails/effectiveness/checks.mjs, packages/work/src/guardrails/effectiveness/results.mjs, packages/work/src/guardrails/effectiveness/revisions.mjs, wiki/guardrail-effectiveness.md]
files: [packages/work/src/guardrails/index.mjs, test/fixtures/application/command-inventory.json, packages/work/test/guardrails.suite.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, packages/work/src/guardrails/history.mjs, packages/work/src/guardrails/effectiveness/results.mjs, packages/work/src/guardrails/effectiveness/health.mjs, packages/work/src/guardrails/effectiveness/revisions.mjs, test/bundle/guidance-rules.test.mjs, wiki/guardrail-effectiveness.md, wiki/guardrails.md, test/arch/work/acd-guidance-approval.test.mjs]
---
# 235/02 · Compare, narrow and retire a guardrail

## User story

As an operator I want the full history when I narrow or withdraw a rule so I can recover an earlier decision.

## Tasks

- [ ] `tasks/00_revision-review.feature` — Compare, narrow and retire a guardrail
