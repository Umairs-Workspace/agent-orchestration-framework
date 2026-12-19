---
type: story
number: 01
slug: paired-replay
title: "Measure the effect on a failure and a legitimate comparison"
parent: 235
status: in-progress
owner: product-owner
created: 2026-12-17
updated: 2026-12-18
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: [235/00]
reads: [wiki/work/235_milestone_guardrail-effectiveness/ARCHITECTURE.md#ADR-002, wiki/work/235_milestone_guardrail-effectiveness/SPEC.md, wiki/work/235_milestone_guardrail-effectiveness/SECURITY.md, wiki/work/235_milestone_guardrail-effectiveness/DECISIONS.md, wiki/work/TESTING.md, wiki/guardrails.md, wiki/decision-challenges.md, packages/work/src/discovery.mjs, packages/work/src/memory-vocabulary.mjs, packages/work/src/decision-challenges.mjs, packages/work/src/commands/test.mjs, packages/work/src/guardrails/brief.mjs, packages/work/src/guardrails/evidence.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/guardrails/evaluation.mjs, packages/work/src/guardrails/history.mjs, test/command/application-assembly.test.mjs, test/support/archive-guidance.mjs, packages/core/src/render-plan.mjs, packages/core/src/guidance-rules.mjs, packages/core/src/application/bindings/commands/test.mjs, packages/core/src/commands/advise.mjs, packages/execution/src/model-ask.mjs, test/arch/memory/acd-recall-pick-single-home.test.mjs, test/arch/memory/acd-recall-pick-is-injected.test.mjs, test/arch/work/acd-guardrail-permission.test.mjs, test/arch/memory/acd-recall-pick-launch.test.mjs, test/arch/work/acd-guidance-approval.test.mjs, packages/work/src/guardrails/index.mjs, test/fixtures/application/command-inventory.json, packages/work/test/guardrails.suite.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, packages/work/src/guardrails/effectiveness/health.mjs, packages/core/src/application/bindings/commands/work/memory.mjs, packages/knowledge/src/memory.mjs, packages/knowledge/src/memory/recall-pick.mjs, packages/knowledge/test/memory-recall-pick.suite.mjs, test/bundle/guidance-rules.test.mjs, test/memory/recall-pick-model.test.mjs, packages/work/src/guardrails/effectiveness/replay.mjs, packages/work/src/guardrails/effectiveness/decisions.mjs, packages/work/src/guardrails/effectiveness/checks.mjs, packages/work/src/guardrails/effectiveness/results.mjs]
files: [packages/work/src/guardrails/index.mjs, test/fixtures/application/command-inventory.json, packages/work/test/guardrails.suite.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, packages/work/src/guardrails/effectiveness/replay.mjs, packages/work/src/guardrails/effectiveness/decisions.mjs, packages/work/src/guardrails/effectiveness/checks.mjs, packages/work/src/guardrails/effectiveness/results.mjs, packages/work/src/guardrails/effectiveness/health.mjs, test/bundle/guidance-rules.test.mjs, packages/core/src/commands/advise.mjs, packages/execution/src/model-ask.mjs, test/arch/work/acd-guardrail-permission.test.mjs, test/arch/memory/acd-recall-pick-launch.test.mjs]
---
# 235/01 · Measure the effect on a failure and a legitimate comparison

## User story

As an operator I want paired observations so I can distinguish catches and false alarms from delivery alone.

## Tasks

- [x] `tasks/00_paired-replay.feature` — Measure the effect on a failure and a legitimate comparison

## Reopened 18 December 2026

Exercise the same flat TAP output in proof and paired replay. Require a unique result from the intended suite and keep a missing baseline inconclusive.
