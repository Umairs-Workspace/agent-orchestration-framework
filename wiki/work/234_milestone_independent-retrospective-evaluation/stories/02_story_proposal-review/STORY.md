---
type: story
number: 02
slug: proposal-review
title: "Review proposals without losing dissent"
parent: 234
status: in-review
owner: product-owner
created: 2026-12-16
updated: 2026-12-17
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
depends: [234/01]
reads: [packages/core/src/prompt.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/arch/command/acd-cli-entry-executes.test.mjs, wiki/work/234_milestone_independent-retrospective-evaluation/ARCHITECTURE.md#ADR-003, wiki/work/234_milestone_independent-retrospective-evaluation/SPEC.md, wiki/work/234_milestone_independent-retrospective-evaluation/SECURITY.md, wiki/work/234_milestone_independent-retrospective-evaluation/DECISIONS.md, wiki/work/TESTING.md, packages/work/src/discovery.mjs, packages/work/src/memory-accounting.mjs, packages/work/src/memory-vocabulary.mjs, packages/work/src/feedback-records.mjs, packages/work/src/regression-record.mjs, packages/work/src/phase-brief.mjs, packages/work/src/records.mjs, packages/work/src/declared-id.mjs, packages/work/src/testing/record.mjs, packages/work/src/guardrails/brief.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/history.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/guardrails/evaluation-packet.mjs, test/command/application-assembly.test.mjs, test/arch/memory/acd-recall-pick-launch.test.mjs, test/support/archive-guidance.mjs, test/bundle/yarn-installation.test.mjs, scripts/workspace-boundaries.mjs, packages/core/src/application/bindings/commands/test.mjs, packages/core/src/commands/advise.mjs, packages/execution/src/model-ask.mjs, packages/execution/test/fixtures/claude-stand-in.mjs, test/arch/work/acd-guardrail-permission.test.mjs, test/arch/work/acd-guidance-approval.test.mjs, packages/acd/assets/variants/codex/workflow.md, packages/work/src/guardrails/index.mjs, packages/work/test/guardrails.suite.mjs, test/fixtures/application/command-inventory.json, packages/work/src/guardrails/evaluation.mjs, packages/acd/assets/commands/retrospective.md, packages/acd/assets/manifest.json, wiki/retrospective-evaluation.md, .agents/skills/aof-retrospective/procedure.md, .claude/commands/aof/retrospective.md, .opencode/commands/aof/retrospective.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-retrospective/procedure.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/retrospective.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/retrospective.md.golden, .aof/aof.apply-journal.json, .aof/aof.lock.json]
files: [packages/core/src/prompt.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/arch/command/acd-cli-entry-executes.test.mjs, packages/work/src/guardrails/evaluation-packet.mjs, .agents/skills/aof-retrospective/SKILL.md, .agents/skills/aof-retrospective/agents/openai.yaml, packages/acd/assets/variants/codex/workflow.md, test/arch/work/acd-guidance-approval.test.mjs, packages/work/src/guardrails/index.mjs, packages/work/test/guardrails.suite.mjs, test/fixtures/application/command-inventory.json, packages/work/src/guardrails/evaluation.mjs, packages/work/src/guardrails/history.mjs, packages/acd/assets/commands/retrospective.md, packages/acd/assets/manifest.json, wiki/retrospective-evaluation.md, .agents/skills/aof-retrospective/procedure.md, .claude/commands/aof/retrospective.md, .opencode/commands/aof/retrospective.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-retrospective/procedure.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/retrospective.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/retrospective.md.golden, .aof/aof.apply-journal.json, .aof/aof.lock.json]
---
# 234/02 · Review proposals without losing dissent

## User story

As an operator I want duplicate proposals and dissent together so I can review the actual change without giving a model control of project policy.

## Tasks

- [x] `tasks/00_proposal-review.feature` — Review proposals without losing dissent
