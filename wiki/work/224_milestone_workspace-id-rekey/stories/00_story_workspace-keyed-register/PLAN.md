# 224/00 · Every place keyed by workspace id is registered — build plan

## Mechanism

The register is a frozen data module in the `store-metadata.mjs` idiom: one entry per place, with
its kind, its id carrier (a column, a JSON field, a file-name pattern or a config key) and its
disposition (ADR-001). It imports nothing from the stores, so every store and every face can import
it without a cycle. It also exports the plan-entry constructors the participants return (ADR-002),
so 01, 02 and 03 agree on the shape without importing each other.

The two census tests read source, not a live database. Use `readRuntimeFiles` from
`test/support/read-src-files.mjs`, which the other `test/arch/store` controls use.
- FF-22401 finds every `CREATE TABLE` and `ALTER TABLE … ADD COLUMN` whose column list holds
  `workspace_id`, including the lazily created side tables.
- FF-22402 finds every runtime-root record whose frozen key list carries `workspaceId`, and every
  path built from a workspace id (`path.join(…workspaceId…)`, and file names that embed one).

Each then compares what it found with the register. Each carries a planted-source self-check, as
`acd-cache-answers-single-predicate` does, so neither can pass by finding nothing.

`prune-projection.mjs` drops its `WORKSPACE_TABLES` literal and takes the `sqlite-table` entries
of the register. A table created lazily may be absent from an old store, so the prune checks
`sqlite_master` first, as `remapRefKeyedTables` does. When the prune deletes an assignment, it also
deletes that assignment's directive (`follows-assignment`). It stays a script: the verb in 224/03
is the move, and the prune remains the delete.

## Verification step

Seed a temporary `AOF_GLOBAL_HOME` store with one row under a phantom id in every registered table,
including the lazy side tables, and one directive for a seeded assignment. Run the prune dry run,
then `--apply`. The dry run must list every table, and the apply must leave no row under that id
anywhere. A dry run that lists 8 tables means the prune still reads its own list.

Then add a scratch `CREATE TABLE t (workspace_id TEXT)` to a source file. FF-22401 must fail and
name `t`. This is the red probe that VERIFICATION.md records.

## Out of scope

- Any rewrite. Moving rows is 01's work and 02's.
- Retiring the prune script. It is still the tool for phantom workspaces (TECH_DEBT item 4).

## Known traps

- Three of the side tables are created by their own module, not by `migrateSchema`. A census that
  reads only `projection-store.mjs` misses them, which is the defect this story exists to fix.
- `loop-starts/` carries the id in the FILE NAME as well as in the record. Register both carriers.
