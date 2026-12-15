---
type: story
number: 02
slug: read-delivery
title: "Read delivery and outstanding assumptions on the board and CLI"
parent: 236
status: in-progress
owner: product-owner
created: 2026-12-14
updated: 2026-12-15
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-002]
depends: [00, 01]
reads: [wiki/work/236_milestone_spec-delivery/SPEC.md, wiki/work/236_milestone_spec-delivery/SECURITY.md, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-001-resolve-delivery-at-creation, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-002-schedule-the-unit-that-owns-the-contract, wiki/work/236_milestone_spec-delivery/DESIGN.md, packages/contracts/src/delivery.mjs, packages/contracts/src/decision-record.mjs, packages/work/src/discovery.mjs, packages/work/src/artifacts.mjs, packages/work/src/store/work-item-store.mjs, apps/ui/src/board/status.tsx, apps/ui/test/support/board-app-harness.mjs, test/arch/work/acd-work-list-contract.test.mjs, packages/work/src/commands/list.mjs, packages/work/src/commands/find.mjs, packages/work/src/read.mjs, packages/work/src/commands/doc.mjs, packages/server/src/board-ui.mjs, apps/ui/src/board/api.ts, apps/ui/src/board/model.ts, apps/ui/src/board/Overview.tsx, apps/ui/src/board/DetailPanel.tsx, apps/ui/src/board/Board.tsx, apps/ui/src/board/BoardLanes.tsx, packages/work/test/read.test.mjs, packages/work/test/command-faces.test.mjs]
files: [packages/work/src/commands/list.mjs, packages/work/src/commands/find.mjs, packages/work/src/read.mjs, packages/work/src/commands/doc.mjs, packages/server/src/board-ui.mjs, apps/ui/src/board/api.ts, apps/ui/src/board/model.ts, apps/ui/src/board/Overview.tsx, apps/ui/src/board/DetailPanel.tsx, apps/ui/src/board/Board.tsx, apps/ui/src/board/BoardLanes.tsx, packages/work/test/read.test.mjs, packages/work/test/command-faces.test.mjs, apps/ui/test/board-delivery.test.mjs]
---
# 236/02 · Read delivery and outstanding assumptions on the board and CLI

## User story

As an operator managing mixed work, I want to identify a milestone's method and inspect its unresolved assumptions so that I know whether to expect a direct build or story refinement.

## Tasks

- [ ] `tasks/00_mixed-board.feature` — Read the same method across CLI and board.
- [ ] `tasks/01_detail.feature` — Follow live decisions and escalation from the selected item.

## Notes

Use the effective record from the answering workspace. Distinguish unavailable data from zero. Security review covers separation of the public summary from raw feedback.
