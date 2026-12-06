---
type: story
number: 06
slug: board-documents
title: "The board is the only copy of the work: documents live on Linear"
parent: 219
depends: [01, 05]
status: in-review
adrs: [ADR-001, ADR-002, ADR-003, ADR-005, ADR-007]
owner: product-owner
created: 2026-12-05
updated: 2026-12-06
schema: 1
aofVersion: 0.1.0
# Refine replaces these empty inline lists. A named document section is path#anchor.
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-001, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-002, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-003, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-005, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-007, wiki/work/209_milestone_azure-devops-work-store/ARCHITECTURE.md#ADR-003, packages/work/src/store/work-item-store.mjs, packages/work/src/store/file-store.mjs, packages/work/src/records.mjs, packages/work/src/discovery.mjs, packages/work/src/store/board-placement.mjs, packages/core/src/application/bindings/effects/table.mjs, test/golden/fixtures/work-stream/run-case.mjs, test/golden/fixtures/work-stream/azure-adapter.test-support.mjs]
files: [packages/work/src/store/board-documents.mjs, packages/work/src/store/board-store.mjs, packages/work/src/store/board-definition.mjs, packages/work/src/store/board-links.mjs, packages/work/src/store/board-conflicts.mjs, packages/work/src/store/board-publication.mjs, packages/work/src/store/board-migration.mjs, packages/work/src/store/work-board.schema.json, schemas/work-board.schema.json, packages/work/src/effects.mjs, packages/core/src/application/bindings/effects/table.mjs, packages/work/src/commands.mjs, packages/work/src/commands/board-documents.mjs, packages/work/src/commands/board-resync.mjs, packages/core/src/application/bindings/command-core.mjs, packages/work/assets/boards/linear/board.yaml, packages/work/assets/boards/linear/adapter.mjs, packages/work/assets/boards/linear/graphql.mjs, packages/work/assets/boards/linear/documents.mjs, packages/work/assets/boards/linear/README.md, test/golden/fixtures/work-stream/linear-board.mjs, test/golden/fixtures/work-stream/linear-recordings.json, test/golden/fixtures/work-stream/linear-adapter.test-support.mjs, test/golden/work-stream.test.mjs, packages/work/test/work-item-store.suite.mjs, packages/work/test/effects.test.mjs, test/work/board-documents.test.mjs, test/work/index.mjs, test/arch/work/acd-board-document-writes-one-door.test.mjs, test/arch/work/acd-board-provider-boundary.test.mjs, test/arch/work/acd-board-templates-load.test.mjs, test/arch/work/index.mjs, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/command/application-assembly.test.mjs, test/command/command-core-contract.test.mjs, test/fixtures/application/command-inventory.json, packages/core/test/application.test.mjs, test/bundle/yarn-installation.test.mjs, scripts/workspace-runtime-audit.json]
---
# 06 · The board is the only copy of the work: documents live on Linear

## User story

As a team that plans in Linear,
I want a milestone's spec and records, each story's user story and acceptance criteria, and each
task's scenarios to live on the board, read and written there by AOF,
so that Linear is the one place the work is defined and tracked, and nothing duplicates it on disk.

## Tasks

- [x] [A board definition says whether it holds the documents](tasks/00_documents-key.feature)
- [x] [Documents, tasks and diagrams have one place each on the board](tasks/01_placement.feature)
- [x] [A phase pulls the board's changes when it starts and pushes its own when it ends](tasks/02_pull-and-push.feature)
- [x] [An edit made on Linear is never lost](tasks/03_merge-and-conflict.feature)
- [ ] [Documents, tasks and diagrams live on the VoiceVox workspace](tasks/04_live.feature)
- [x] [A task ticked in the STORY template's code-span form reaches the board done](tasks/05_code-span-task-ticks.feature) (F-09, `@bug`)
- [x] [A board that stores Markdown in its own style keeps wiki/work as AOF wrote it](tasks/06_board-styled-markdown.feature) (F-08, `@bug`)

## Notes

- Linear's own layout (RESEARCH, "How Linear lays out work", 2026-12-05): a project is "a grouping
  of issues that have a clear outcome or planned completion date" and its overview is the spec's
  "source of truth"; documents attach to projects, initiatives and issues; an issue has a Markdown
  description; sub-issues split an issue.
- The mapping to build: milestone SPEC → project overview (`content`); ARCHITECTURE, RESEARCH,
  DESIGN, VERIFICATION → project documents; STORY (user story) and EXAMPLES → issue description;
  PLAN → issue document; task `.feature` → a sub-issue with its scenarios in its description.
- AOF fetches an item's documents from the board when a phase needs them and writes changes back.
  The build runs a task's scenarios as tests, so the runner reads them from the board too.
- Unmeasured: whether the client-credentials app may create documents and sub-issues, and size
  limits on a description or document (none documented).
- 2026-12-05 (operator, at the contract): wiki/work stays committed while an item is in flight and
  loses what Linear holds when its milestone completes (Q1, story 08). A conflict on the same lines
  stops the item and keeps both texts (Q2). Tasks are sub-issues; diagrams go up as SVGs; mocks,
  their HTML, observability and AOF's other data stay in wiki/work (Q3). ADR-007 records all three.
