---
type: story
number: 00
slug: compare-guard
title: "A board that cannot refuse a stale write is still guarded"
parent: 219
depends: []
status: done
owner: product-owner
created: 2026-12-04
updated: 2026-12-04
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-002]
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-001, test/golden/fixtures/work-stream/azure-adapter.test-support.mjs, test/golden/fixtures/work-stream/azure-devops/adapter.mjs, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-002, wiki/work/209_milestone_azure-devops-work-store/ARCHITECTURE.md#ADR-003, wiki/work/219_milestone_linear-work-store/RESEARCH.md, packages/work/src/store/board-links.mjs, packages/work/src/store/board-placement.mjs, packages/work/src/store/work-item-store.mjs, test/golden/fixtures/work-stream/azure-devops/board.yaml, test/golden/fixtures/work-stream/alternate-board.yaml]
files: [packages/work/src/store/work-board.schema.json, schemas/work-board.schema.json, packages/work/src/store/board-definition.mjs, packages/work/src/store/board-publication.mjs, packages/work/src/store/board-conflicts.mjs, packages/work/src/store/board-store.mjs, packages/work/test/work-item-store.suite.mjs, test/golden/work-stream.test.mjs]
---
# 00 · A board that cannot refuse a stale write is still guarded

## User story

As a team lead whose tracker accepts any write, I want AOF to check the board before it changes
an item and to notice a teammate's edit even when AOF's own write overwrote it, so that our board
edits are never silently lost and the workflow stops just as it does on Azure.

## Tasks

- [x] [A board definition declares its guard, poll interval and preview](tasks/00_definition-keys.feature)
- [x] [A compare board is read before every write to a linked item](tasks/01_compare-before-write.feature)
- [x] [An edit AOF's own write overwrote stops the workflow at the next poll](tasks/02_overwritten-edits.feature)
- [x] [Provider-guarded boards behave as before and messages name no provider](tasks/03_provider-boards-unchanged.feature)

## Notes

Own the three optional definition keys from ADR-001 (`guard`, `poll.intervalMs`,
`capabilities.dryRun`) and their loader, the read-and-compare before an ordinary write under
`compare`, the `foreign` observation latch, and the generic wording for a deleted item. The Azure
and alternate definitions validate and replay unchanged. Exercise `compare` with a fixture board in
the store suite, not by changing the alternate board, which the 150 captures replay.

`dryRun` is only loaded and exposed here. Its first caller is 02.
