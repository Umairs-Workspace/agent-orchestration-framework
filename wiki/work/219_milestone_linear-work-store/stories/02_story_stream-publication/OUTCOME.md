
# 02 · An operator can move an existing stream onto the selected board — Outcome

## Delivered

### One verb publishes an existing stream to the selected board
`aof work publish-stream` publishes every live stream item and every backlog item to the board `work.store.manifest` selects, parents before children and dependencies before dependents, then in stream order with the backlog last. Each item goes through the 209 publication journal.

### The dry run previews the publication and writes nothing
`aof work publish-stream --dry-run` reads the board and lists, per item, the create, link or verify it would perform with its relations and order. It names what cannot be represented before anything is written: an unmapped type or status refuses the run, and a dependency on an item outside the set (such as an archived one) or one the definition's `dryRun` refuses is listed as left off.

### An interrupted or repeated run publishes each item exactly once
An interrupted run resumes from the journal. A repeated run finds each item by its board key and verifies or reconciles it rather than creating another. An item found by its key adopts the found ID and values as acknowledged and is reconciled with a guarded update.

### Backlog items live on the board without a rank
A published backlog item carries backlog membership and no rank. Promoting a linked backlog item updates its board item, as reindex and renumber do. A recorded stop on any linked backlog item refuses `--next-item`.

### Only the journal writes to a board
FF-21902 fails any `applyChanges` call outside `board-publication.mjs` and `board-conflicts.mjs`.

## Assumptions

- **Live items only** — archived items stay out of the migration. A dependency on one is left off the board and kept in the local `depends:`.
