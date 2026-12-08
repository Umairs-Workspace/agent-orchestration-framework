# 224/03 · The operator previews and applies a rekey with one verb, on each node — Outcome

## Delivered

### One verb merges a duplicate workspace id on a node
`aof mesh rekey --from <duplicate> --to <canonical>` previews every move, collision, blocker and the history it leaves, writing nothing (not even an absent store), and with `--apply` moves the projection store, the journal and the mesh-root files, with the identity last, then records the plan and every losing record in `<meshRoot>/rekeys/<from>--<to>.json`.

### The apply refuses when it cannot be safe
`--apply` takes the node's launcher lock, so it refuses with the daemon's pid while the desktop app runs; a blocker, or a malformed or identical pair of ids, refuses it before the first write; and a store that fails part way is named, the identity left unmoved, so the same apply finishes the move.

### The verb costs nothing until it runs
Only the command module loads at assembly; the engine, both participant modules and the register load on the first preview or apply.

## Assumptions

- **Daemons stopped for an apply** — the move is consistent because no daemon writes during it, which the launcher lock enforces; a pty session that outlives its daemon is outside that lock.
