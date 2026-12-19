---
type: story
number: 00
slug: approve-guidance
title: "Review guidance alongside a project check"
parent: 232
status: in-progress
owner: product-owner
created: 2026-12-16
updated: 2026-12-18
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [packages/work/src/guardrails/history.mjs, wiki/work/232_milestone_lessons-guide-agents/SPEC.md, wiki/work/232_milestone_lessons-guide-agents/ARCHITECTURE.md, wiki/work/232_milestone_lessons-guide-agents/SECURITY.md, wiki/work/232_milestone_lessons-guide-agents/DECISIONS.md, wiki/work/TESTING.md, packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/discovery.mjs, packages/work/test/guardrails.suite.mjs, test/arch/work/acd-guardrail-permission.test.mjs, packages/work/src/declared-id.mjs, packages/work/src/memory-vocabulary.mjs, test/arch/work/acd-guidance-approval.test.mjs, test/arch/work/index.mjs, test/fixtures/application/command-inventory.json]
files: [packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/history.mjs, packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/guardrails/proposal.mjs, test/arch/work/acd-guidance-approval.test.mjs, test/arch/work/index.mjs, test/fixtures/application/command-inventory.json]
---
# 232/00 · Review guidance alongside a project check

## User story

As an operator I want to approve a scoped instruction, review question or evidence requirement without giving up a test for the same lesson.

## Tasks

- [x] `tasks/00_review.feature` — Review guidance alongside a project check

## Notes

Use the existing guardrail command and a separate guidance revision.

## Reopened 18 December 2026

Recheck an existing approval against the same lesson after checkout conversion, including rollback.
