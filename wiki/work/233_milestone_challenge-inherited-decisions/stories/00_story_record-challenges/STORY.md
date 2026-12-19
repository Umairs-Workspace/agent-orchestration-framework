---
type: story
number: 00
slug: record-challenges
title: "Record reliance and hold affected work"
parent: 233
status: in-progress
owner: product-owner
created: 2026-12-16
updated: 2026-12-19
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [wiki/work/233_milestone_challenge-inherited-decisions/SPEC.md, wiki/work/233_milestone_challenge-inherited-decisions/ARCHITECTURE.md, wiki/work/233_milestone_challenge-inherited-decisions/SECURITY.md, wiki/work/233_milestone_challenge-inherited-decisions/DECISIONS.md, wiki/work/TESTING.md, packages/work/src/guardrails/project.mjs, packages/work/src/discovery.mjs, packages/work/src/phase-brief.mjs, packages/work/src/plan-store.mjs, test/loop/review-stays-cold.test.mjs, packages/work/src/decision-challenges.mjs, packages/work/src/decision-review.mjs, packages/work-loop/src/commands/drive.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/assess.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/core/src/application/bindings/commands/start.mjs, packages/work/src/commands/item-status.mjs, test/fixtures/application/command-inventory.json, test/arch/work/acd-decision-challenges.test.mjs, test/arch/work/index.mjs]
files: [packages/work/src/decision-challenges.mjs, packages/work/src/decision-review.mjs, packages/work-loop/src/commands/drive.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/assess.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/core/src/application/bindings/commands/start.mjs, packages/work/src/commands/item-status.mjs, test/fixtures/application/command-inventory.json, test/arch/work/acd-decision-challenges.test.mjs, test/arch/work/index.mjs]
---
# 233/00 · Record reliance and hold affected work

## User story

As an executing agent I want to report evidence before I change a peer so that unaffected work can continue.

## Tasks

- [x] `tasks/00_record-challenges.feature` — Record reliance and hold affected work

## Reopened 18 December 2026

Extend the affected-work check to story spans, milestone ranges and equivalent numeric references. Prove the disputed story stays held and unrelated siblings can proceed.

## Project trial for milestone 20 · 19 December 2026

Check for unresolved contradictions before direct regression gate entry.

An operator can invoke the gate directly outside an autonomous session. Apply the existing decision hold before a direct launch, targeted evidence publication or checkpoint resume. Leave the settlement with the operator.
