# 224/03 · The operator previews and applies a rekey with one verb — build plan

## Mechanism

`workspace-rekey.mjs` is the engine. It takes the participants by injection, in the order
data stores, then runtime files, then identity, and exposes `previewRekey` and `applyRekey`.

`previewRekey`:
- refuses a malformed or equal pair, using `normalizeId`'s alphabet;
- calls every participant's `plan`;
- adds whether `to` is known on this node, and the register's `history` places that still
  mention `from`.

`applyRekey`:
- takes the launcher lock through the binding's `acquireMeshLauncherLock`, and refuses with the
  holder's pid when the lock is held;
- re-plans, and refuses on any `blocker` before the first write;
- applies each participant in order, and records the plan and each participant's outcome to
  `rekeys/<from>--<to>.json` through `writeText`;
- releases the lock in a `finally`.

A participant that throws stops the run. The participants already done stay done (ADR-002), and the
coded result names the participant that failed.

The face follows the `recover-push` and `resync` shape. Every refusal is a returned, coded
outcome, and only a store that refuses to open throws. `--json` prints the outcome document as it
is. The human face prints one section per store, then the order and restart guidance.

The core binding wires the participants from 224/01 and 224/02, with the services they take: the
journal opener, the loop record homes and the pin seam. The mesh contribution lists the command
after `meshRecoverPushCommand`.

## Verification step

In a temporary `AOF_GLOBAL_HOME`, seed "a1" in every registered place through the real writers.
Run the built CLI with `aof mesh rekey --from a1 --to c9`, then with `--apply`, then the preview
again. The last run must say that nothing names "a1". Next, hold the launcher lock from a second
process and run `--apply`. It must refuse and name that pid. A green run with the lock held means
the engine took a lock under some name other than the launcher's.

Then make the live run (task 02) on this node. Publish a scratch project under its path-derived
id, pin a canonical id and publish it again: that is a real duplicate in the live stores.

## Out of scope

- Detecting duplicates or choosing the canonical id. The operator names both (SPEC).
- Sending the rekey to other nodes (ADR-005).
- Retiring `prune-projection.mjs`. It remains the delete tool.

## Known traps

- The launcher lock's default name is the one the daemons hold. Do not pass `lockName`.
- Release the lock even on a refusal that comes after it was taken, such as a blocker found on
  the re-plan, or the next `aof mesh desktop run` will wait on a stale owner.
