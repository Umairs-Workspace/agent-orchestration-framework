# 224/01 · The projection store and the journal move a duplicate id — build plan

## Mechanism

There are two participants, one per database. Each has the contract from 224/00: `plan` reads and
returns entries, and `apply` writes them.

The projection participant iterates the register's `sqlite-table` entries for this database.
- It skips tables absent from `sqlite_master`, as `remapRefKeyedTables` does.
- For a table whose primary key includes `workspace_id`, it finds the collisions with a self-join on
  the other key columns. The register's `collisionWinner` (224/00, ADR-003) decides each one.
- The losers are read whole into the plan, and the rest move by `UPDATE … SET workspace_id = to`.
- Before planning any move, it checks the assignment, recovery-push and resync tables for blockers,
  using `ACTIVE_ASSIGNMENT_STATES` and the requested and dispatched words. Import those words from
  their modules and spell none of them.
- `apply` re-plans inside one `BEGIN IMMEDIATE`, deletes the losers, updates the rest, and commits.

The journal participant opens `journal.sqlite` through the effects binding's opener, at the path
`effectsJournalPath` answers, never a path of its own. It rewrites every `workspaceId` value equal
to `from` at any depth of `payload`, and the `ws:<from>` collapse key. Event ids are left alone, and
the plan lists them as history (ADR-007). It also uses one transaction.

`remapRefKeyedTables` (`projection-store.mjs`) is the pattern to follow: table presence first, one
transaction, and a returned count rather than a throw.

## Verification step

Build a temporary `AOF_GLOBAL_HOME` with a projection store and a journal seeded through their real
writers, not with raw INSERTs, so that the lazily created tables exist the way production creates
them. Seed "a1" with rows in every registered table, one collision per keyed table, and one owed
journal event. Plan, check the entries, apply, and then run plan again. The second plan must be
empty. A non-empty second plan means a table moved only partly, or a collision was left behind.

## Out of scope

- The lock, the order of the stores, and the move's record file are 224/03's.
- Descriptor files, loop records and pins are 224/02's.
- The board's re-render. It reads the store, so once the rows have moved it needs nothing.

## Known traps

- `projection_metadata` holds `_global` rows. Never move a row whose `workspace_id` is not `from`.
- `global_node_workspaces` is keyed `(node_id, workspace_id)`. A collision there is the same node
  listed under both ids, and the two rows are identical apart from the id.
