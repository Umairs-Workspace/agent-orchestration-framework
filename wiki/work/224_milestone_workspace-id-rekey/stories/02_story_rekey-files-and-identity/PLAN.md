# 224/02 · The runtime files, the pins and the checkouts move — build plan

## Mechanism

This story has three participants, each with the plan and apply contract from 224/00. They are
composed in `rekey-file-participants.mjs`.

- **Descriptors.** The registry's snapshot already derives a descriptor's path from its id
  (`global-node-registry.mjs:164`, including `flatLeaf`). Derive both paths the same way and spell
  no second join. A move rewrites `workspaceId` inside the JSON and renames the file through
  `writeText`, then unlinks the old file.
- **Loop records.** Each record home gains `rekeyWorkspaceRecords({ from, to, apply })` inside its
  existing factory: `ask-request.mjs` for asks, and `stop-request.mjs` for stops, resumes and starts.
  The method reads through the home's own reads, rewrites the one `workspaceId` field and writes
  through the home's own `writeText` path, keeping the frozen key order. A start request is also
  renamed, because its id is in the file name. The participant takes these methods from the
  bindings and never builds a path itself.
- **Identity.** This runs last (ADR-002 and ADR-006). Find the workspaces that resolve to `from`:
  the `from` descriptor's `project_root`, and `checkouts/<from>`. Ask `resolveWorkspaceId` for each,
  and never re-derive the id yourself. Rewrite the pin through `pinWorkspaceIdInCheckout` and the
  marker through `writeRepoPublishedMarker`. Rename `checkouts/<from>` with `rename` after the
  blocker check: both directories present is a blocker, and nothing is ever removed.

The participants decide each collision with the register's `collisionWinner` (224/00). Import it,
and do not restate the rule.

## Verification step

In a temporary `AOF_GLOBAL_HOME` with a fixture project and a fixture checkout, seed "a1" in one
descriptor, one ask, one stop, one resume and one start, and pin it in the project and the
checkout. Apply, then call `resolveWorkspaceId` on the project and on the checkout through the real
loader. Both must answer "c9". Any answer of "a1" means the identity step ran on a stale read, or
did not run at all.

## Out of scope

- The SQLite stores. They are 224/01's.
- Sessions and presence. They are `transient` (ADR-001), they expire while the daemons are
  stopped, and they are re-written under the new id after the restart.
- Committing a rewritten pin. The diff is the operator's to commit.

## Known traps

- `loop-starts` separates its two name parts with `--`, and `startSegmentOf` refuses a part that
  carries `--`. Use the home's own segment function for the new name.
- `pinWorkspaceIdInCheckout` is not exported from the package root. Its binding is
  `bindings/mesh/worker-repo-admission.mjs`, so take it from there.
