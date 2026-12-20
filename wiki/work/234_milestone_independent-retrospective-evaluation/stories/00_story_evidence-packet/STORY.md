---
type: story
number: 00
slug: evidence-packet
title: "Inspect the evidence before sharing it"
parent: 234
status: in-progress
owner: product-owner
created: 2026-12-16
updated: 2026-12-20
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [wiki/work/234_milestone_independent-retrospective-evaluation/ARCHITECTURE.md#ADR-001, wiki/work/234_milestone_independent-retrospective-evaluation/SPEC.md, wiki/work/234_milestone_independent-retrospective-evaluation/SECURITY.md, wiki/work/234_milestone_independent-retrospective-evaluation/DECISIONS.md, wiki/work/TESTING.md, packages/work/src/discovery.mjs, packages/work/src/memory-accounting.mjs, packages/work/src/memory-vocabulary.mjs, packages/work/src/feedback-records.mjs, packages/work/src/regression-record.mjs, packages/work/src/phase-brief.mjs, packages/work/src/records.mjs, packages/work/src/declared-id.mjs, packages/work/src/testing/record.mjs, packages/work/src/guardrails/brief.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/history.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/guardrails/evaluation-packet.mjs, test/command/application-assembly.test.mjs, test/arch/memory/acd-recall-pick-launch.test.mjs, test/support/archive-guidance.mjs, test/bundle/yarn-installation.test.mjs, scripts/workspace-boundaries.mjs, packages/core/src/application/bindings/commands/test.mjs, packages/core/src/commands/advise.mjs, packages/execution/src/model-ask.mjs, packages/execution/test/fixtures/claude-stand-in.mjs, test/arch/work/acd-guardrail-permission.test.mjs, test/arch/work/acd-guidance-approval.test.mjs, packages/acd/assets/variants/codex/workflow.md, packages/work/src/guardrails/index.mjs, packages/work/test/guardrails.suite.mjs, test/fixtures/application/command-inventory.json]
files: [test/arch/work/acd-guardrail-permission.test.mjs, packages/work/src/guardrails/index.mjs, packages/work/test/guardrails.suite.mjs, test/fixtures/application/command-inventory.json, packages/work/src/guardrails/evaluation-packet.mjs, packages/work/src/guardrails/project.mjs, packages/core/src/application/bindings/commands/test.mjs]
---
# 234/00 · Inspect the evidence before sharing it

## User story

As an operator I want to preview the material a fresh evaluator can see so I can spot gaps and protect unrelated work.

## Tasks

- [x] `tasks/00_evidence-packet.feature` — Inspect the evidence before sharing it

## Reopened 18 December 2026

Carry findings explicitly routed by the milestone register into the selected story’s evaluation. Exclude unrelated sibling evidence and distinguish unavailable execution evidence from a pass.

## Project trial for milestone 20 · 19 December 2026

Include applicable approved launch guidance and its originating lesson in the evaluation of a completed full gate.

The first milestone 20 preview included the failed and successful gate rows but omitted 13/R1 from all six earlier lessons. Rank the source of matching verification guidance ahead of general text overlap. Keep guidance separate from observed checks.

## Project trial for milestone 21 · 20 December 2026

Follow consecutive resumes that name the preceding unfinished row on the same commit and scope. Keep the final verdict and applicable guidance. An orphan, a broken chain or an unfinished attempt supplies no completed result.
