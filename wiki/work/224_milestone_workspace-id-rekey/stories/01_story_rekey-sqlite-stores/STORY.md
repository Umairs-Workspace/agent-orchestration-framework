---
type: story
number: 01
slug: rekey-sqlite-stores
title: "The projection store and the journal move a duplicate id's rows onto the canonical id"
parent: 224
depends: [224/00]
status: not-started
adrs: [ADR-002, ADR-003, ADR-004, ADR-007]
owner: product-owner
created: 2026-12-07
updated: 2026-12-07
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-002, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-003, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-004, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-007, packages/mesh/src/workspace-keyed-places.mjs, packages/mesh/src/projection-store.mjs, packages/mesh/src/store-metadata.mjs, packages/mesh/src/assignment-record.mjs, packages/mesh/src/assignment-directive.mjs, packages/mesh/src/recovery-push.mjs, packages/mesh/src/resync.mjs, packages/mesh/src/publisher.mjs, packages/effects/src/journal.mjs, packages/effects/src/journal-open.mjs, packages/core/src/application/bindings/effects/journal.mjs, packages/core/src/application/bindings/global-work-store.mjs, packages/mesh/test/support/mesh-services.mjs, packages/mesh/test/projections.test.mjs]
files: [packages/mesh/src/rekey-sqlite-participants.mjs, packages/mesh/src/workspace-keyed-places.mjs, packages/mesh/package.json, packages/mesh/test/rekey-sqlite-participants.suite.mjs, packages/mesh/test/index.mjs]
---
# 01 · The projection store and the journal move a duplicate id's rows onto the canonical id

## User story

As the operator, I want every row a duplicate id holds in the projection store and the effects
journal to be previewed and then moved onto the canonical id, so that the fleet, the board and
dispatch read one workspace with its whole history, and a row that cannot move is reported to me
rather than lost.

## Tasks

- [ ] [The projection store moves a duplicate id's rows onto the canonical id](tasks/00_projection-store-moves.feature)
- [ ] [The journal follows the id its reactors read](tasks/01_journal-moves.feature)

## Notes

- Q1, answered by the operator on 2026-12-07: the newer row wins, and the `to` row wins a tie or a
  missing time (ADR-003, option a).
- Q2, answered by the operator on 2026-12-07: journal event ids, committed run records and
  `work_item_runs.record_json` bodies stay as history (ADR-007).
- The participants return plan entries in the shape 224/00 exports, and they take no lock. The
  lock and the store-by-store order belong to 224/03.
