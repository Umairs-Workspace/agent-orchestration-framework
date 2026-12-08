# 224/01 · The projection store and the journal move a duplicate id's rows onto the canonical id — Outcome

## Delivered

### The projection store's rows move from one workspace id to another
`createRekeySqliteParticipants` plans and applies the move of every row the duplicate id holds in every register table onto the canonical id in one transaction per store, rewriting `global_resync_requests`' `<workspaceId>::<itemRef>` key with its column; a directive follows its assignment.

### A key held under both ids keeps one row and hands back the other
Where `(workspace_id, key)` exists under both ids the newer row stays and a tie goes to the canonical id (`collisionWinner`); every losing row is returned whole in the apply's result, never silently dropped.

### Live dispatch under the duplicate blocks the move
A running assignment, a pending recovery push or a pending resync request under the duplicate id is a blocker that refuses the whole apply before its first write; settled and finished ones move.

### The journal follows the id its reactors read
An owed event's `workspaceId`, wherever the payload carries it, and its `ws:<id>` collapse key are rewritten to the canonical id; event ids stay as history, and a newer canonical event still supersedes a moved one.

## Assumptions

- **Injected openers** — the participants open the projection store and the journal through openers the core bindings inject, because `@aof/mesh` does not depend on `@aof/effects`.
