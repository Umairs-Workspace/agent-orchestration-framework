---
type: story
number: 02
slug: history-review
title: "Learn from corrections in earlier conversations"
parent: 240
status: in-review
owner: product-owner
created: 2026-12-17
updated: 2026-12-18
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: [240/01]
reads: [test/arch/command/acd-harness-boundaries.test.mjs, wiki/work/240_milestone_init-harness/SPEC.md, wiki/work/240_milestone_init-harness/ARCHITECTURE.md#ADR-002, wiki/work/240_milestone_init-harness/SECURITY.md, wiki/work/240_milestone_init-harness/COMPLIANCE.md, wiki/work/240_milestone_init-harness/DECISIONS.md, wiki/work/TESTING.md, packages/work/src/observe.mjs, wiki/guardrails.md, wiki/guardrail-effectiveness.md, README.md, wiki/init-harness.md, packages/core/src/application/bindings/commands/init-update.mjs, packages/core/src/harness/initialize.mjs, packages/core/src/harness/history.mjs, test/fixtures/application/command-inventory.json, packages/core/test/work-init.suite.mjs]
files: [test/arch/command/acd-harness-boundaries.test.mjs, README.md, wiki/init-harness.md, packages/core/src/application/bindings/commands/init-update.mjs, packages/core/src/harness/initialize.mjs, packages/core/src/harness/history.mjs, test/fixtures/application/command-inventory.json, packages/core/test/work-init.suite.mjs]
---
# 240/02 · Learn from corrections in earlier conversations

## User story

As a project maintainer I want to see which earlier corrections deserve attention so that a fresh session can avoid the same mistake without learning the wrong lesson.

## Tasks

- [x] `tasks/00_history-review.feature` — Learn from corrections in earlier conversations

## Notes

See D2 for the operator boundary. The installed project command uses the read-only inventory and session helpers. The existing-harness warning precedes any history access. See ADR-003 for the follow-up.

Report missing or edited guidance per runtime before selecting sessions. In Extend, preview the project asset plan and confirm the repair before applying. Review stays read-only.
