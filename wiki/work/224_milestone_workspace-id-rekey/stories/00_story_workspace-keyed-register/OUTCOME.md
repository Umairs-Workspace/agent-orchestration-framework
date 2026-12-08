# 224/00 · Every place keyed by workspace id is registered, and the prune reaches all of them — Outcome

## Delivered

### One register names every place that holds a workspace id
`WORKSPACE_KEYED_PLACES` in `packages/mesh/src/workspace-keyed-places.mjs` is the one frozen list of every SQLite table, journal field, runtime file, config key, checkout directory and committed run record keyed by workspace id, each with its kind, its carrier and a disposition (`move`, `follows-assignment`, `transient` or `history`).

### An unregistered workspace-keyed place fails the build
FF-22401 fails when any `packages/*/src` module creates or alters a table with a `workspace_id` column that the register does not name, and FF-22402 fails when a frozen key list carrying `workspaceId`, or a path built from a workspace id, is not in it.

### The prune reaches every workspace-keyed table
`scripts/prune-projection.mjs --workspace <id>` takes its tables from the register and deletes from all thirteen, skips a table an older store never created, and deletes an assignment's directive with its assignment; it stays dry-run by default.

## Assumptions

- **Source-text census** — the censuses find a table or key list by reading source text, so a table name or key list assembled at run time from fragments is outside what they can see.
