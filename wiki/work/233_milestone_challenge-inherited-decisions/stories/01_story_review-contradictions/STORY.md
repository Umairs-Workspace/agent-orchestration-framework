---
type: story
number: 01
slug: review-contradictions
title: "Review a contradiction and ask the operator"
parent: 233
status: done
owner: product-owner
created: 2026-12-16
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: [233/00]
reads: [wiki/work/233_milestone_challenge-inherited-decisions/SPEC.md, wiki/work/233_milestone_challenge-inherited-decisions/ARCHITECTURE.md, wiki/work/233_milestone_challenge-inherited-decisions/SECURITY.md, wiki/work/233_milestone_challenge-inherited-decisions/DECISIONS.md, wiki/work/TESTING.md, packages/work/src/guardrails/project.mjs, packages/work/src/discovery.mjs, packages/work/src/phase-brief.mjs, packages/work/src/plan-store.mjs, test/loop/review-stays-cold.test.mjs, packages/work/src/decision-challenges.mjs, packages/work/src/decision-review.mjs, packages/work/src/commands/resume.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/decision-review/coordinator.mjs, packages/work-loop/src/decision-review/driver.mjs, packages/work-loop/src/ask-request.mjs, test/loop/decision-challenge.test.mjs, test/loop/index.mjs]
files: [packages/work/src/decision-challenges.mjs, packages/work/src/decision-review.mjs, packages/work/src/plan-store.mjs, packages/work/src/commands/resume.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/decision-review/coordinator.mjs, packages/work-loop/src/decision-review/driver.mjs, packages/work-loop/src/ask-request.mjs, test/loop/decision-challenge.test.mjs, test/loop/index.mjs]
---
# 233/01 · Review a contradiction and ask the operator

## User story

As an operator I want a focused independent review and a durable question so I can choose whether to retain the disputed clause.

## Tasks

- [x] `tasks/00_review-contradictions.feature` — Review a contradiction and ask the operator
