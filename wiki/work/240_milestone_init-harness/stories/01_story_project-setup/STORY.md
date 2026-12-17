---
type: story
number: 01
slug: project-setup
title: "Initialize the harness without losing project settings"
parent: 240
status: not-started
owner: product-owner
created: 2026-12-17
updated: 2026-12-17
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [test/arch/command/acd-harness-boundaries.test.mjs, test/arch/command/index.mjs, wiki/work/240_milestone_init-harness/SPEC.md, wiki/work/240_milestone_init-harness/ARCHITECTURE.md#ADR-001, wiki/work/240_milestone_init-harness/SECURITY.md, wiki/work/240_milestone_init-harness/COMPLIANCE.md, wiki/work/240_milestone_init-harness/DECISIONS.md, wiki/work/TESTING.md, packages/core/src/application/bindings/work/init.mjs, packages/core/src/render-plan.mjs, packages/core/src/model.mjs, packages/core/src/asset-base.mjs, packages/core/src/claude-settings.mjs, packages/core/src/workspace.mjs, packages/core/src/lock.mjs, packages/core/src/aof-gitignore.mjs, packages/core/src/work/headroom.mjs, README.md, packages/core/assets/bundle.json, packages/core/assets/init-harness.md, packages/core/src/application/assemble.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/bindings/commands/init-update.mjs, packages/core/test/work-init.suite.mjs, packages/work/src/guardrails/index.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/command/application-assembly.test.mjs, test/fixtures/application/command-inventory.json, wiki/init-harness.md, packages/core/src/harness/initialize.mjs]
files: [test/arch/command/acd-harness-boundaries.test.mjs, test/arch/command/index.mjs, README.md, packages/core/assets/bundle.json, packages/core/assets/init-harness.md, packages/core/src/application/assemble.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/bindings/commands/init-update.mjs, packages/core/test/work-init.suite.mjs, packages/work/src/guardrails/index.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/command/application-assembly.test.mjs, test/fixtures/application/command-inventory.json, wiki/init-harness.md, packages/core/src/harness/initialize.mjs]
---
# 240/01 · Initialize the harness without losing project settings

## User story

As a project maintainer I want to preview and initialize AOF safely so that I can try it in an existing project without losing local work.

## Tasks

- [ ] `tasks/00_project-setup.feature` — Initialize the harness without losing project settings

## Notes

See D1 for the operator boundary. Account installation is optional.
