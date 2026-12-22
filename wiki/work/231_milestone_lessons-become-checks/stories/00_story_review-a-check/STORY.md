---
type: story
number: 00
slug: review-a-check
title: "Review and verify a project check"
parent: 231
status: in-progress
owner: product-owner
created: 2026-12-16
updated: 2026-12-21
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [wiki/work/231_milestone_lessons-become-checks/SPEC.md, wiki/work/231_milestone_lessons-become-checks/SECURITY.md, wiki/work/231_milestone_lessons-become-checks/ARCHITECTURE.md#adr-001-separate-review-from-execution, packages/work/src/memory-vocabulary.mjs, packages/work/src/declared-id.mjs, packages/work/src/audit/controls.mjs, packages/work/src/commands/test.mjs, packages/work/package.json, packages/core/src/application/bindings/commands/test.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/test/application.test.mjs, test/command/application-assembly.test.mjs, test/fixtures/application/command-inventory.json, test/bundle/yarn-installation.test.mjs, packages/acd/assets/commands/retrospective.md, packages/acd/assets/manifest.json, packages/work/test/index.mjs, test/arch/work/index.mjs, scripts/generate-bundle-manifest.mjs, wiki/work/TESTING.md, .agents/skills/aof-retrospective/procedure.md, .agents/skills/aof-retrospective/SKILL.md, .agents/skills/aof-retrospective/agents/openai.yaml, .aof/aof.apply-journal.json, .aof/aof.lock.json, .claude/commands/aof/retrospective.md, .opencode/commands/aof/retrospective.md, packages/acd/assets/variants/codex/workflow.md, packages/work/src/commands.mjs, test/golden/baselines/work-init/default/project/.agents/skills/aof-retrospective/procedure.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/retrospective.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/retrospective.md.golden, packages/work/src/discovery.mjs, packages/work/test/work-item-store.suite.mjs, packages/work/src/testing/toolchain.mjs, packages/work/src/grade.mjs, packages/knowledge/src/memory-config.mjs, packages/acd/assets/bundle.json, packages/core/src/work/bundle-manifest.mjs, packages/acd/assets/v2/variants/codex/workflow.md, test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs, packages/work/src/plan-gate.mjs, packages/work/src/review-capture.mjs]
files: [packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/package.json, packages/core/src/application/bindings/commands/test.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/test/application.test.mjs, test/command/application-assembly.test.mjs, test/fixtures/application/command-inventory.json, test/bundle/yarn-installation.test.mjs, packages/acd/assets/commands/retrospective.md, packages/acd/assets/manifest.json, packages/work/test/index.mjs, packages/work/test/guardrails.suite.mjs, test/arch/work/index.mjs, test/arch/work/acd-guardrail-permission.test.mjs, wiki/guardrails.md, .agents/skills/aof-retrospective/procedure.md, .agents/skills/aof-retrospective/SKILL.md, .agents/skills/aof-retrospective/agents/openai.yaml, .aof/aof.apply-journal.json, .aof/aof.lock.json, .claude/commands/aof/retrospective.md, .opencode/commands/aof/retrospective.md, packages/acd/assets/variants/codex/workflow.md, packages/work/src/commands.mjs, packages/work/src/commands/test.mjs, test/golden/baselines/work-init/default/project/.agents/skills/aof-retrospective/procedure.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/retrospective.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/retrospective.md.golden]
---
# 231/00 · Review and verify a project check

## User story

As an operator I want to turn one correction into a check I can review, prove and withdraw so a fresh session catches the same error.

## Tasks

- [x] `tasks/00_review.feature` — Inspect a proposal and decide on one revision
- [x] `tasks/01_prove.feature` — Confirm enforcement and withdraw protection

## Notes

D1 and D2 cover permission and choice. Use the printing service for a clean checkout proof.

## Reopened 18 December 2026

Recheck the review, registration, approval and withdrawal of an executable check across LF and CRLF checkouts. Demonstrate a real rejection and a legitimate pass with only the approved suite. If the test deadline expires, report the timeout and leave the check unverified.

## Project trial for milestone 20 · 19 December 2026

Require passing test evidence before spending a launch when the project enables regression preflight.

Lesson 20/R3 repeated the missed checks behind 13/R1. The agent saw a selection of 204 suites and started the gate without running the outstanding tests. The check belongs at the AOF launch boundary because the project runner cannot inspect AOF’s evidence before it starts.

## Project trial for milestone 21 · 20 December 2026

Validate active milestone tables that cite test files. Name the affected controls and the required `enforced by` column. Keep pending paths valid until the implementation step and preserve older invariant-only registers.

## Project trial for milestone 22 · 21 December 2026

Check that the current product still matches the full gate before accepting an opted-in milestone.

Workforce 22/R2 traced two inherited failures to the rebase after the green gate for 21. Enforce this at the acceptance decision, including local edits and unavailable history. Keep targeted acceptance and the explicit reasoned override separate.
