---
type: story
number: 02
slug: stream-publication
title: "An operator can move an existing stream onto the selected board"
parent: 219
depends: [00]
status: done
owner: product-owner
created: 2026-12-04
updated: 2026-12-04
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-005]
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-001, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-005, wiki/work/209_milestone_azure-devops-work-store/ARCHITECTURE.md#ADR-002, packages/work/src/store/board-links.mjs, packages/work/src/store/board-conflicts.mjs, packages/work/src/store/board-definition.mjs, packages/work/src/store/file-store.mjs, packages/work/src/discovery.mjs, packages/work/src/dependencies.mjs, packages/work/src/commands/board-publish.mjs, packages/work/src/commands/promote.mjs, packages/work/src/store/work-item-store.mjs, packages/work/src/store/board-placement.mjs, packages/work/src/store/file-placement.mjs, packages/work/src/stream-transitions.mjs, test/arch/work/acd-board-provider-boundary.test.mjs]
files: [packages/work/src/commands/board-publish-stream.mjs, packages/work/src/store/board-migration.mjs, packages/work/src/store/board-publication.mjs, packages/work/src/store/board-placement.mjs, packages/work/src/store/board-store.mjs, packages/work/src/commands.mjs, packages/work/package.json, packages/work/test/work-item-store.suite.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/assemble.mjs, packages/core/test/application.test.mjs, test/fixtures/application/command-inventory.json, test/arch/work/acd-work-command-route-coverage.test.mjs, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/command/command-core-contract.test.mjs, test/command/application-assembly.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, scripts/workspace-runtime-audit.json, test/bundle/yarn-installation.test.mjs, test/arch/work/acd-board-writes-through-the-journal.test.mjs, test/arch/work/index.mjs]
---
# 02 · An operator can move an existing stream onto the selected board

## User story

As a team lead adopting a board for a project that already has a stream, I want one command that
previews and then publishes every live and backlog item with its parent, dependencies and order,
so that we adopt the board without starting over, re-typing items or ending up with duplicates.

## Tasks

- [x] [The dry run previews the whole stream's publication and writes nothing](tasks/00_dry-run.feature)
- [x] [What the board cannot represent is reported before anything is written](tasks/01_unrepresentable.feature)
- [x] [An interrupted or repeated run publishes each item exactly once](tasks/02_resume-and-repeat.feature)
- [x] [Backlog items publish without a rank, and promoting one updates its board item](tasks/03_backlog-and-promote.feature)
- [x] [The new verb is registered in every census that lists the work commands](tasks/04_verb-registration.feature)

## Notes

Own `aof work publish-stream [--dry-run]` (ADR-005): the plan order, the dry run and its
report of what cannot be represented, resume and repeat through the journal, publication of
backlog items, and board coordination when a linked backlog item is promoted. Exercise it here
against a project-owned fixture board in the store suite. 03 proves it against the recorded Azure
and Linear boards. Own FF-21902 and its red probe.

A dependency the board cannot carry, whether it is on an archived item outside the set or is a
relation the definition's `dryRun` refuses, is left off and listed. The local `depends:` keeps it
(EXAMPLES Q1, the operator, 2026-12-04).

This story writes `board-store.mjs` and `board-publication.mjs` after 00. Name each census it
moves in its tasks (209 R1).
