---
type: story
number: 01
slug: render-project-rules
title: "Apply the approved rule to Claude and Codex"
parent: 232
status: in-progress
owner: product-owner
created: 2026-12-16
updated: 2026-12-18
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: [232/00]
reads: [test/arch/work/acd-guidance-approval.test.mjs, packages/work/src/guardrails/history.mjs, test/support/archive-guidance.mjs, wiki/work/232_milestone_lessons-guide-agents/SPEC.md, wiki/work/232_milestone_lessons-guide-agents/ARCHITECTURE.md, wiki/work/232_milestone_lessons-guide-agents/SECURITY.md, wiki/work/232_milestone_lessons-guide-agents/DECISIONS.md, wiki/work/TESTING.md, packages/work/src/guardrails/index.mjs, packages/work/src/guardrails/project.mjs, packages/work/src/guardrails/proposal.mjs, packages/work/src/guardrails/guidance.mjs, packages/work/src/discovery.mjs, packages/core/src/application/bindings/commands/assets/apply.mjs, packages/core/src/model.mjs, packages/core/src/adapters.mjs, packages/core/src/codex-settings.mjs, packages/core/src/workspace.mjs, packages/core/src/aof-gitignore.mjs, packages/core/test/codex-native-assets.suite.mjs, packages/core/src/application/bindings/dsl.mjs, packages/core/src/render-plan.mjs, packages/core/src/adapter-warnings.mjs, packages/core/src/guidance-rules.mjs, test/bundle/guidance-rules.test.mjs, test/bundle/index.mjs]
files: [test/support/archive-guidance.mjs, packages/core/src/application/bindings/dsl.mjs, packages/core/src/render-plan.mjs, packages/core/src/adapter-warnings.mjs, packages/core/src/guidance-rules.mjs, test/bundle/guidance-rules.test.mjs, test/bundle/index.mjs]
---
# 232/01 · Apply the approved rule to Claude and Codex

## User story

As a project maintainer I want to apply scoped rules with AOF and retain local instructions so that each assistant sees the reviewed text in the appropriate directory.

## Tasks

- [x] `tasks/00_apply.feature` — Apply the approved rule to Claude and Codex

## Notes

Use the project rule renderer and the ordinary asset apply operation.

## Reopened 18 December 2026

Verify delivery, repeat application and withdrawal of converted Claude and Codex rules while preserving operator text and rejecting substantive edits.

Include only approved Claude paths in Git. Prove that removing the last rule keeps unrelated local files ignored. Inspect both runtimes on a clean checkout.
