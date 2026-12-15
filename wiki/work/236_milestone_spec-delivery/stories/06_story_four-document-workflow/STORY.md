---
type: story
number: 06
slug: four-document-workflow
title: "Deliver the four-document workflow on both runtimes"
parent: 236
status: not-started
owner: product-owner
created: 2026-12-14
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-002, ADR-003, ADR-004]
depends: [02, 04, 05]
reads: [wiki/work/236_milestone_spec-delivery/SPEC.md, wiki/work/236_milestone_spec-delivery/SECURITY.md, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-001-resolve-delivery-at-creation, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-002-schedule-the-unit-that-owns-the-contract, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-003-verify-the-pre-acceptance-revision, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-004-select-one-lesson-source-per-owner, wiki/planning/spec-delivery.md, packages/contracts/src/delivery.mjs, packages/contracts/src/work-plan.mjs, packages/contracts/src/decision-record.mjs, packages/work/src/commands/item-status.mjs, packages/work/src/commands/find.mjs, packages/work/src/memory-vocabulary.mjs, packages/work/src/commands/assess.mjs, packages/work/src/commands/observe.mjs, packages/work-loop/src/engine.mjs, packages/core/src/work/bundle-compose.mjs, packages/acd/assets/commands/add-milestone.md, packages/acd/assets/templates/milestone/SPEC.md, scripts/generate-bundle-manifest.mjs, wiki/work/TESTING.md]
files: [packages/acd/assets/commands/build.md, packages/acd/assets/commands/refine.md, packages/acd/assets/commands/verify.md, packages/acd/assets/commands/retrospective.md, packages/acd/assets/commands/assess.md, packages/acd/assets/commands/validate.md, packages/acd/assets/references/workflow-contract.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/commands/build.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/v2/references/workflow-contract-v2.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/templates/milestone/STATE.md, packages/acd/assets/templates/shared/OUTCOME.md, packages/acd/assets/bundle.json, packages/acd/assets/v2/bundle.json, packages/acd/assets/manifest.json, packages/core/src/work/bundle.mjs, packages/work/src/commands/continue.mjs, packages/work-loop/src/commands/drive.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, test/work/verify-outcome-per-type.test.mjs, test/work/roundtrip-loop-proof.test.mjs, test/run/outcome-template.test.mjs, packages/work/test/verify-authors-outcome.suite.mjs, test/golden/work-init.test.mjs, README.md, docs/acd.md, wiki/workflow.md, wiki/documents.md, wiki/prompt-audit.md, packages/acd/assets/templates/milestone/DECISIONS.md, packages/acd/assets/references/decision-review.md, .agents/skills/aof-assess/SKILL.md, .agents/skills/aof-assess/agents/openai.yaml, .agents/skills/aof-build/SKILL.md, .agents/skills/aof-build/agents/openai.yaml, .agents/skills/aof-build/procedure.md, .agents/skills/aof-refine/SKILL.md, .agents/skills/aof-refine/agents/openai.yaml, .agents/skills/aof-refine/procedure.md, .agents/skills/aof-retrospective/SKILL.md, .agents/skills/aof-retrospective/agents/openai.yaml, .agents/skills/aof-retrospective/procedure.md, .agents/skills/aof-validate/SKILL.md, .agents/skills/aof-validate/agents/openai.yaml, .agents/skills/aof-verify/SKILL.md, .agents/skills/aof-verify/agents/openai.yaml, .agents/skills/aof-verify/procedure.md, .aof/templates/work/milestone/AOF.md, .aof/templates/work/milestone/ARCHITECTURE.md, .aof/templates/work/milestone/COMPLIANCE.md, .aof/templates/work/milestone/DECISIONS.md, .aof/templates/work/milestone/DESIGN.md, .aof/templates/work/milestone/RESEARCH.md, .aof/templates/work/milestone/SECURITY.md, .aof/templates/work/milestone/SPEC.md, .aof/templates/work/milestone/STATE.md, .aof/templates/work/milestone/UAT.md, .aof/templates/work/milestone/VERIFICATION.md, .aof/templates/work/shared/OUTCOME.md, .claude/aof/workflows/decision-review.md, .claude/commands/aof/assess.md, .claude/commands/aof/build.md, .claude/commands/aof/refine.md, .claude/commands/aof/retrospective.md, .claude/commands/aof/validate.md, .claude/commands/aof/verify.md, .codex/aof/workflows/decision-review.md, .codex/aof/workflows/workflow-contract-v2.md, .codex/aof/workflows/workflow-contract.md, .opencode/commands/aof/assess.md, .opencode/commands/aof/build.md, .opencode/commands/aof/refine.md, .opencode/commands/aof/retrospective.md, .opencode/commands/aof/validate.md, .opencode/commands/aof/verify.md]
---
# 236/06 · Deliver the four-document workflow on both runtimes

## User story

As a Claude Code or Codex operator, I want to finish small changes with four concise documents so that I can spend less time managing handoffs while retaining an auditable result.

## Tasks

- [ ] `tasks/00_runtime-workflow.feature` — Use the four documents across both runtime installs.
- [ ] `tasks/01_matched-walkthrough.feature` — Check the same defect and measure costs from matched baselines.

## Notes

Use the existing execution and learning outcomes. Measure rather than promise a reduction. Use disposable fixtures and record missing telemetry explicitly. Security review covers prompt authority and the handoff to real evidence.
