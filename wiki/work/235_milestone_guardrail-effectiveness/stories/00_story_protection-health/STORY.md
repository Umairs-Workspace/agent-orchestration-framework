---
type: story
number: 00
slug: protection-health
title: "Find a lapse in protection"
parent: 235
status: in-progress
owner: product-owner
created: 2026-12-17
updated: 2026-12-21
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [packages/core/src/lock.mjs, packages/core/src/model.mjs, packages/core/src/workspace.mjs, packages/core/src/application/bindings/dsl.mjs, packages/core/src/adapters.mjs, packages/core/src/codex-settings.mjs, packages/knowledge/src/commands/memory.mjs, wiki/work/235_milestone_guardrail-effectiveness/ARCHITECTURE.md#ADR-001, wiki/work/235_milestone_guardrail-effectiveness/SPEC.md, wiki/work/235_milestone_guardrail-effectiveness/SECURITY.md, wiki/work/235_milestone_guardrail-effectiveness/DECISIONS.md, wiki/work/TESTING.md, wiki/guardrails.md, wiki/decision-challenges.md, packages/work/src/discovery.mjs, packages/work/src/memory-vocabulary.mjs, packages/work/src/decision-challenges.mjs, packages/work/src/commands/test.mjs, packages/work/src/guardrails/brief.mjs, packages/work/src/guardrails/evidence.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/guardrails/evaluation.mjs, packages/work/src/guardrails/history.mjs, test/command/application-assembly.test.mjs, test/support/archive-guidance.mjs, packages/core/src/render-plan.mjs, packages/core/src/guidance-rules.mjs, packages/core/src/application/bindings/commands/test.mjs, packages/core/src/commands/advise.mjs, packages/execution/src/model-ask.mjs, test/arch/memory/acd-recall-pick-single-home.test.mjs, test/arch/memory/acd-recall-pick-is-injected.test.mjs, test/arch/work/acd-guardrail-permission.test.mjs, test/arch/memory/acd-recall-pick-launch.test.mjs, test/arch/work/acd-guidance-approval.test.mjs, packages/work/src/guardrails/index.mjs, test/fixtures/application/command-inventory.json, packages/work/test/guardrails.suite.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, packages/work/src/guardrails/effectiveness/health.mjs, packages/core/src/application/bindings/commands/work/memory.mjs, packages/knowledge/src/memory.mjs, packages/knowledge/src/memory/recall-pick.mjs, packages/knowledge/test/memory-recall-pick.suite.mjs, test/bundle/guidance-rules.test.mjs, test/memory/recall-pick-model.test.mjs]
files: [packages/work/src/guardrails/project.mjs, packages/core/src/codex-settings.mjs, packages/work/src/guardrails/index.mjs, test/fixtures/application/command-inventory.json, packages/work/test/guardrails.suite.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, packages/work/src/guardrails/effectiveness/health.mjs, packages/core/src/guidance-rules.mjs, packages/core/src/application/bindings/commands/work/memory.mjs, packages/core/src/application/bindings/commands/test.mjs, packages/knowledge/src/memory.mjs, packages/knowledge/src/memory/recall-pick.mjs, packages/knowledge/test/memory-recall-pick.suite.mjs, test/bundle/guidance-rules.test.mjs, test/memory/recall-pick-model.test.mjs, test/arch/work/acd-guardrail-permission.test.mjs]
---
# 235/00 · Find a lapse in protection

## User story

As an operator I want to trace a recurrence to the broken link so I can repair the existing guardrail.

## Tasks

- [x] `tasks/00_protection-health.feature` — Find a lapse in protection

## Reopened 18 December 2026

Check that inspection, recall and the installed harness command agree about incomplete and ineffective guardrails, including after a green rerun.

Include approved guidance in recovery before reviewing more history. Identify the missing runtime and preserve the approval. Treat unavailable delivery evidence as unknown.

## Project trial for milestone 20 · 19 December 2026

Keep delivered guidance eligible for recall until a paired replay demonstrates prevention on both runtimes.

Guidance 13/R1 was delivered to both runtimes and still missed the launch decision. Report current delivery and unknown effectiveness separately. Require a complete comparison with prevention on both runtimes and no misses or false alarms before claiming protection.

## Project trial for milestone 22 · 21 December 2026

Keep a recurrence, a delivered warning and a demonstrated prevention distinct.

Workforce 22/R1 repeated the shared-page incident. A later build brief can now retrieve 21/R1. That replay cannot establish that the original developer received or acted on the lesson.
