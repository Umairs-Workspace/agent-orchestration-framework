# 229/06 · aof:continue is aof:build — Outcome

## Delivered

### The step is build
The step is `build` wherever a person types or reads it: `/aof:build` on every runtime, the loop phase, the drive verb, the board's action label, the config keys and flags; `continue` is refused where it was accepted.

### Old run records read as build
A run recorded before the rename reads as `build` through one translation table, `@aof/contracts/legacy-run-values` (FF-22906), and no read rewrites a record.

### Update carries a project over
`aof work update` rewrites the renamed config keys, removes the retired command renders and keeps any copy a person edited.
