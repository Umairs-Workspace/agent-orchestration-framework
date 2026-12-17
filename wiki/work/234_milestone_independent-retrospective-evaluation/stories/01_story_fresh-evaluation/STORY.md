---
type: story
number: 01
slug: fresh-evaluation
title: "Ask a fresh evaluator for prevention"
parent: 234
status: in-review
owner: product-owner
created: 2026-12-16
updated: 2026-12-17
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: [234/00]
reads: [wiki/work/234_milestone_independent-retrospective-evaluation/ARCHITECTURE.md#ADR-002, wiki/work/234_milestone_independent-retrospective-evaluation/SPEC.md, wiki/work/234_milestone_independent-retrospective-evaluation/SECURITY.md, wiki/work/234_milestone_independent-retrospective-evaluation/DECISIONS.md, wiki/work/TESTING.md, packages/work/src/discovery.mjs, packages/work/src/memory-accounting.mjs, packages/work/src/memory-vocabulary.mjs, packages/work/src/feedback-records.mjs, packages/work/src/regression-record.mjs, packages/work/src/phase-brief.mjs, packages/work/src/records.mjs, packages/work/src/declared-id.mjs, packages/work/src/testing/record.mjs, packages/work/src/guardrails/brief.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/history.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/guardrails/evaluation-packet.mjs, test/command/application-assembly.test.mjs, test/arch/memory/acd-recall-pick-launch.test.mjs, test/support/archive-guidance.mjs, test/bundle/yarn-installation.test.mjs, scripts/workspace-boundaries.mjs, packages/core/src/application/bindings/commands/test.mjs, packages/core/src/commands/advise.mjs, packages/execution/src/model-ask.mjs, packages/execution/test/fixtures/claude-stand-in.mjs, test/arch/work/acd-guardrail-permission.test.mjs, test/arch/work/acd-guidance-approval.test.mjs, packages/acd/assets/variants/codex/workflow.md, packages/work/src/guardrails/index.mjs, packages/work/test/guardrails.suite.mjs, test/fixtures/application/command-inventory.json, packages/work/src/guardrails/evaluation.mjs, packages/execution/test/model-ask.suite.mjs, scripts/workspace-runtime-audit.json]
files: [test/arch/memory/acd-recall-pick-launch.test.mjs, packages/work/src/guardrails/index.mjs, packages/work/test/guardrails.suite.mjs, test/fixtures/application/command-inventory.json, packages/work/src/guardrails/evaluation.mjs, packages/core/src/application/bindings/commands/test.mjs, packages/core/src/commands/advise.mjs, packages/execution/src/model-ask.mjs, packages/execution/test/model-ask.suite.mjs, scripts/workspace-runtime-audit.json]
---
# 234/01 · Ask a fresh evaluator for prevention

## User story

As an operator I want an independent second opinion about missed concerns so I can distinguish an actionable gap from an unsupported claim.

## Tasks

- [x] `tasks/00_fresh-evaluation.feature` — Ask a fresh evaluator for prevention
