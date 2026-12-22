---
type: story
number: 02
slug: deliver-at-decision
title: "Carry the lesson and evidence to the next decision"
parent: 232
status: in-progress
owner: product-owner
created: 2026-12-16
updated: 2026-12-21
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
depends: [232/00]
reads: [packages/work/package.json, test/loop/plan/work-stop-resume.test.mjs, test/support/archive-guidance.mjs, wiki/work/232_milestone_lessons-guide-agents/SPEC.md, wiki/work/232_milestone_lessons-guide-agents/ARCHITECTURE.md, wiki/work/232_milestone_lessons-guide-agents/SECURITY.md, wiki/work/232_milestone_lessons-guide-agents/DECISIONS.md, wiki/work/TESTING.md, packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/discovery.mjs, packages/work/src/commands/assess.mjs, packages/work/src/commands/run-start.mjs, packages/work/src/phase-brief-read.mjs, packages/work-loop/src/commands/start.mjs, packages/work/src/records.mjs, packages/core/src/application/bindings/commands/continue.mjs, packages/work/src/guardrails/brief.mjs, packages/work/src/commands/continue.mjs, packages/work/src/commands/item-status.mjs, test/work/lifecycle/guidance-brief.test.mjs, test/work/lifecycle/index.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/mesh/worker-execution.mjs, packages/mesh/src/worker-execution.mjs, test/fixtures/application/command-inventory.json, test/loop/drive-command-phase-drivers.test.mjs, packages/work-loop/test/runtime/phases.suite.mjs, wiki/guardrails.md, packages/acd/assets/manifest.json, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, packages/acd/assets/commands/refine.md, packages/acd/assets/v2/commands/refine.md, .claude/commands/aof/refine.md, test/golden/baselines/work-init/default/project/.claude/commands/aof/refine.md.golden, test/golden/baselines/work-init/all-practices/project/.claude/commands/aof/refine.md.golden, .opencode/commands/aof/refine.md, test/golden/baselines/work-init/default/project/.opencode/commands/aof/refine.md.golden, test/golden/baselines/work-init/all-practices/project/.opencode/commands/aof/refine.md.golden, .agents/skills/aof-refine/procedure.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-refine/procedure.md.golden, test/golden/baselines/work-init/all-practices/project/.agents/skills/aof-refine/procedure.md.golden, .agents/skills/aof-refine/SKILL.md, .agents/skills/aof-refine/agents/openai.yaml, packages/acd/assets/commands/build.md, packages/acd/assets/v2/commands/build.md, .claude/commands/aof/build.md, test/golden/baselines/work-init/default/project/.claude/commands/aof/build.md.golden, .opencode/commands/aof/build.md, test/golden/baselines/work-init/default/project/.opencode/commands/aof/build.md.golden, .agents/skills/aof-build/procedure.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-build/procedure.md.golden, .agents/skills/aof-build/SKILL.md, .agents/skills/aof-build/agents/openai.yaml, packages/acd/assets/commands/retrospective.md, .claude/commands/aof/retrospective.md, test/golden/baselines/work-init/default/project/.claude/commands/aof/retrospective.md.golden, .opencode/commands/aof/retrospective.md, test/golden/baselines/work-init/default/project/.opencode/commands/aof/retrospective.md.golden, .agents/skills/aof-retrospective/procedure.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-retrospective/procedure.md.golden, .agents/skills/aof-retrospective/SKILL.md, .agents/skills/aof-retrospective/agents/openai.yaml, packages/work/src/guardrails/evidence.mjs, test/bundle/yarn-installation.test.mjs, packages/core/src/application/bindings/commands/start.mjs, scripts/golden.mjs, scripts/generate-bundle-manifest.mjs, packages/work/src/guardrails/history.mjs, packages/work/src/identity.mjs, packages/work/src/commands/resume.mjs]
files: [packages/work/package.json, test/loop/plan/work-stop-resume.test.mjs, packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/brief.mjs, packages/work/src/commands/continue.mjs, packages/work/src/commands/item-status.mjs, test/work/lifecycle/guidance-brief.test.mjs, test/work/lifecycle/index.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/mesh/worker-execution.mjs, packages/mesh/src/worker-execution.mjs, test/fixtures/application/command-inventory.json, test/loop/drive-command-phase-drivers.test.mjs, packages/work-loop/test/runtime/phases.suite.mjs, wiki/guardrails.md, packages/acd/assets/manifest.json, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, packages/acd/assets/commands/refine.md, packages/acd/assets/v2/commands/refine.md, .claude/commands/aof/refine.md, test/golden/baselines/work-init/default/project/.claude/commands/aof/refine.md.golden, test/golden/baselines/work-init/all-practices/project/.claude/commands/aof/refine.md.golden, .opencode/commands/aof/refine.md, test/golden/baselines/work-init/default/project/.opencode/commands/aof/refine.md.golden, test/golden/baselines/work-init/all-practices/project/.opencode/commands/aof/refine.md.golden, .agents/skills/aof-refine/procedure.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-refine/procedure.md.golden, test/golden/baselines/work-init/all-practices/project/.agents/skills/aof-refine/procedure.md.golden, .agents/skills/aof-refine/SKILL.md, .agents/skills/aof-refine/agents/openai.yaml, packages/acd/assets/commands/build.md, packages/acd/assets/v2/commands/build.md, .claude/commands/aof/build.md, test/golden/baselines/work-init/default/project/.claude/commands/aof/build.md.golden, .opencode/commands/aof/build.md, test/golden/baselines/work-init/default/project/.opencode/commands/aof/build.md.golden, .agents/skills/aof-build/procedure.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-build/procedure.md.golden, .agents/skills/aof-build/SKILL.md, .agents/skills/aof-build/agents/openai.yaml, packages/acd/assets/commands/retrospective.md, .claude/commands/aof/retrospective.md, test/golden/baselines/work-init/default/project/.claude/commands/aof/retrospective.md.golden, .opencode/commands/aof/retrospective.md, test/golden/baselines/work-init/default/project/.opencode/commands/aof/retrospective.md.golden, .agents/skills/aof-retrospective/procedure.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-retrospective/procedure.md.golden, .agents/skills/aof-retrospective/SKILL.md, .agents/skills/aof-retrospective/agents/openai.yaml, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/evidence.mjs, test/bundle/yarn-installation.test.mjs, packages/core/src/application/bindings/commands/start.mjs]
---
# 232/02 · Carry the lesson and evidence to the next decision

## User story

As an architect or developer I want the relevant lesson and outstanding evidence before I decide so I can check an external interface independently.

## Tasks

- [x] `tasks/00_brief.feature` — Carry the lesson and evidence to the next decision
- [x] `tasks/01_evidence.feature` — Keep independent evidence visible

## Notes

Use a fictional archive peer and run with memory off. Test the handoff before the first model turn.

## Project trial for milestone 20 · 19 December 2026

Include approved launch guidance when verifying a milestone whose product scope omits the test infrastructure.

The Workforce verification session received 13/R1 but skipped the selected suites. Make the decision visible at verification even when the product areas and the work directory differ. Keep explicit decision and area queries scoped to what the caller asked for.

## Project trial for milestone 21 · 20 December 2026

At refinement, show the canonical table header and run scoped validation and doctor. At verification, finish record writes first and pass the content from the automatic preview to each batch. Stop on drift and refresh the preview.

## Project trial for milestone 22 · 21 December 2026

Before editing a story, surface earlier build mistakes and near misses tied to files the story will change.

Workforce 22/R1 repeated 21/R1 on the agent page. Link a completed lesson to the story it cites and compare that story’s declared files and reads with current writes. Two readers of a shared dependency alone do not qualify. Keep unapproved history advisory and outside any evidence requirement.
