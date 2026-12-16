---
type: story
number: 00
slug: adopt-existing-test-maps
title: "Adopt the workflow without remapping tests"
parent: 239
status: in-review
owner: product-owner
created: 2026-12-15
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-001-explain-the-complete-change-before-narrowing, packages/work/src/testing/toolchain.mjs, wiki/work/TESTING.md, packages/core/src/application/bindings/config-inspect.mjs, packages/work/src/testing/layout.mjs, packages/core/src/application/bindings/commands/init-update.mjs, packages/acd/assets/commands/map-tests.md, packages/acd/assets/commands/refine.md, packages/acd/assets/commands/build.md, packages/acd/assets/commands/verify.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/v2/commands/build.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/v2/variants/codex/workflow.md, test/work/lifecycle/work-update-test-layout.test.mjs, test/work/lifecycle/map-tests-command.test.mjs, test/testing/test-layout-check.test.mjs, packages/core/src/work/update.mjs, packages/core/test/work-update.suite.mjs, packages/core/src/render-plan.mjs, test/loop/autonomous-shell-out-prompt.test.mjs, packages/work-loop/src/loop-start.mjs]
files: [packages/work/src/testing/layout.mjs, packages/core/src/application/bindings/commands/init-update.mjs, packages/acd/assets/commands/map-tests.md, packages/acd/assets/commands/refine.md, packages/acd/assets/commands/build.md, packages/acd/assets/commands/verify.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/v2/commands/build.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/manifest.json, test/work/lifecycle/work-update-test-layout.test.mjs, test/work/lifecycle/map-tests-command.test.mjs, test/testing/test-layout-check.test.mjs, test/golden/baselines/work-init, .agents/skills, .claude/commands/aof, .opencode/commands/aof, .aof/aof.lock.json, .aof/aof.apply-journal.json, packages/core/src/application/bindings/config-inspect.mjs, test/golden/baselines/work-update/customised-update/project/.claude/commands/aof/refine.md.golden, packages/core/src/work/update.mjs, packages/core/src/render-plan.mjs, test/loop/autonomous-shell-out-prompt.test.mjs]
---
# 239/00 · Adopt the workflow without remapping tests

## User story

As a project maintainer, I want an upgrade to recognise my existing runner and test map so that my team can use targeted verification without losing project-specific rules.

## Tasks

- [x] `tasks/00_upgrade.feature` — Adopt verification without remapping a project

## Notes

- On initial setup, let `map-tests` establish test roots, prerequisites, selection granularity, reporting and resume capabilities. Read the existing project guide before proposing a change.
- On `work update`, distribute build, refine and verify guidance to both runtimes. Preview conflicts with local guidance and explain how to reconcile them. Preserve custom commands, mappings, guides and explicit opt-outs.
- Exercise an existing Node TAP project that needs one suite per invocation, a runner with per-file counts and a project without a custom gate. Ask to repair only missing or stale capabilities. An unchanged second update should do nothing.
