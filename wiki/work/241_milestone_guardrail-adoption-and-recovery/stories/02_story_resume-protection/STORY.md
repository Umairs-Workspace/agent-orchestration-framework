---
type: story
number: 02
slug: resume-protection
title: "Resume incomplete guardrails"
parent: 241
status: in-progress
owner: product-owner
created: 2026-12-18
updated: 2026-12-18
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: [241/01]
reads: [wiki/work/241_milestone_guardrail-adoption-and-recovery/SPEC.md, wiki/work/241_milestone_guardrail-adoption-and-recovery/ARCHITECTURE.md#ADR-002, packages/work/src/guardrails/inventory.mjs, packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/effectiveness/health.mjs, packages/core/src/harness/initialize.mjs, packages/acd/assets/commands/build-harness.md, packages/core/test/work-init.suite.mjs, packages/work/test/guardrails.suite.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, wiki/init-harness.md, wiki/guardrails.md]
files: [packages/acd/assets/manifest.json, test/golden/baselines/work-init/default/project/.agents/skills/aof-build-harness/procedure.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/build-harness.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/build-harness.md.golden, packages/work/src/guardrails/inventory.mjs, packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/effectiveness/health.mjs, packages/core/src/harness/initialize.mjs, packages/acd/assets/commands/build-harness.md, packages/core/test/work-init.suite.mjs, packages/work/test/guardrails.suite.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, wiki/init-harness.md, wiki/guardrails.md]
---
# 241/02 · Resume incomplete guardrails

## User story

As a project maintainer I want to see which protection needs attention before mining new history so that I can trust an existing guardrail.

## Tasks

- [ ] `tasks/00_resume-protection.feature` — Resume incomplete guardrails
