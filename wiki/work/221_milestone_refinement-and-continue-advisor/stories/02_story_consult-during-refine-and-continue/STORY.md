---
type: story
number: 02
slug: consult-during-refine-and-continue
title: "Consult on material refine and continue decisions"
parent: 221
depends: [00, 01]
status: in-review
adrs: [ADR-001, ADR-002, ADR-003]
owner: product-owner
created: 2026-12-06
updated: 2026-12-06
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/221_milestone_refinement-and-continue-advisor/ARCHITECTURE.md#ADR-001, wiki/work/221_milestone_refinement-and-continue-advisor/ARCHITECTURE.md#ADR-002, wiki/work/221_milestone_refinement-and-continue-advisor/ARCHITECTURE.md#ADR-003, wiki/work/221_milestone_refinement-and-continue-advisor/RESEARCH.md, packages/acd/assets/commands/refine.md, packages/acd/assets/commands/continue.md, packages/core/src/commands/advise.mjs, packages/execution/src/session-driver.mjs, packages/acd/assets/bundle.json, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/manifest.json, packages/core/test/bundle-runtime-variants.suite.mjs, test/arch/command/acd-bundle-runtime-variants.test.mjs, README.md]
files: [packages/acd/assets/bundle.json, packages/acd/assets/variants/claude/refine.md, packages/acd/assets/variants/claude/continue.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/manifest.json, packages/core/test/bundle-runtime-variants.suite.mjs, test/arch/command/acd-bundle-runtime-variants.test.mjs, .agents/skills/aof-refine/procedure.md, .agents/skills/aof-continue/procedure.md, .claude/commands/aof/refine.md, .claude/commands/aof/continue.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, README.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-refine/procedure.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-continue/procedure.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/continue.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/refine.md.golden, test/golden/baselines/work-init/all-practices/project/.agents/skills/aof-refine/procedure.md.golden, test/golden/baselines/work-init/all-practices/project/.claude/commands/aof/refine.md.golden]
---
# 02 · Consult on material refine and continue decisions

## User story

As an operator running autonomous refine or continue, I want the parent to seek advice when a material decision stalls, check the evidence and record the outcome so that I can review its reasoning and answer choices that need my authority.

## Tasks

- [x] [Consult once for a material autonomous decision](tasks/00_triggers.feature)
- [x] [Check advice against the project record and retain operator authority](tasks/01_ownership.feature)
- [ ] [Witness consultation in both phases for every runtime pair](tasks/02_live-matrix.feature)
