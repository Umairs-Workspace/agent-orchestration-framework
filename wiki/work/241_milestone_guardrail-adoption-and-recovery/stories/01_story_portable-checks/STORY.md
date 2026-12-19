---
type: story
number: 01
slug: portable-checks
title: "Keep approved checks portable"
parent: 241
status: in-progress
owner: product-owner
created: 2026-12-18
updated: 2026-12-18
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [wiki/work/241_milestone_guardrail-adoption-and-recovery/SPEC.md, wiki/work/241_milestone_guardrail-adoption-and-recovery/ARCHITECTURE.md#ADR-001, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/guardrails/effectiveness/checks.mjs, packages/work/src/guardrails/effectiveness/revisions.mjs, packages/work/src/guardrails/effectiveness/health.mjs, packages/work/test/guardrails.suite.mjs]
files: [packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/guardrails/effectiveness/checks.mjs, packages/work/src/guardrails/effectiveness/revisions.mjs, packages/work/src/guardrails/effectiveness/health.mjs, packages/work/test/guardrails.suite.mjs]
---
# 241/01 · Keep approved checks portable

## User story

As a project maintainer I want to review a guardrail in another checkout without losing the decision so that I can trust an existing guardrail.

## Tasks

- [x] `tasks/00_portable-checks.feature` — Keep approved checks portable
