---
type: story
number: 08
slug: completion-clears-board-documents
title: "Completing a milestone leaves no second copy of what Linear holds"
parent: 219
depends: [06]
status: in-progress
adrs: [ADR-005, ADR-007]
owner: product-owner
created: 2026-12-05
updated: 2026-12-05
schema: 1
aofVersion: 0.1.0
# Refine replaces these empty inline lists. A named document section is path#anchor.
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-007, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-005, packages/work/src/store/board-documents.mjs, packages/work/src/store/board-store.mjs, packages/work/src/store/board-links.mjs, packages/work/src/store/file-placement.mjs, packages/core/src/application/bindings/commands/archive.mjs]
files: [packages/work/src/store/board-placement.mjs, packages/work/src/commands/archive.mjs, packages/work/src/store/board-documents.mjs, test/work/board-archive.test.mjs, test/work/index.mjs, test/golden/work-stream.test.mjs, test/golden/fixtures/work-stream/run-case.mjs, packages/work/test/work-item-store.suite.mjs, test/golden/fixtures/work-stream/linear-board.mjs]
---
# 08 · Completing a milestone leaves no second copy of what Linear holds

## User story

As a team whose work lives on Linear,
I want archiving an accepted milestone to push its documents, check they read back from the board,
and only then delete them from wiki/work, keeping its mocks, run records and other AOF files,
so that once the work is done Linear is its only copy, and nothing on disk can go stale beside it.

## Tasks

- [ ] [Archive deletes only what reads back from the board](tasks/00_archive-checks-then-deletes.feature)
- [ ] [AOF's other files survive completion, and only a document-holding board changes](tasks/01_rest-survives.feature)

## Notes

- Raised by the operator at 219/06's contract, 2026-12-05 (219/06 Q1): committing wiki/work's
  working state is fine while an item is in flight, as long as it is deleted when the milestone
  completes. Only the board-held files are deleted (ADR-007); the rest stays and archives as today.
- Today archive is refused on every board (`work-board-archive-local-only`,
  `packages/work/src/store/board-placement.mjs`). Under `documents: board` it becomes this
  story's push, check, delete and move. A board that does not hold the documents still refuses.
- Running `aof:archive` is the operator's yes. Nothing is deleted by the loop or by verify on
  their own.
