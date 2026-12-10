# 02 · A parked run does not outlive its accepted item — build plan

## Mechanism

Three changes, each on a seam that already exists; no new edge, event or daemon.

The exemption lives in the store's pure scan, `staleRunningRuns`: today any run whose last ask is
open is skipped. Make the skip conditional on the scanned item not being `done`. The scan receives
item objects, so read the status the caller resolved; if a caller hands an item without a status,
treat it as not done (the safe direction keeps today's behaviour). Because every reclaim path —
run-start, the loop's own scan and `aof work resume` — goes through this one scan, they all get the
same rule, which is ADR-003's intent.

The reach lives in `work:run-start`. Beside the existing scan set (the started item, plus foreign
items whose owner's presence is stale), add every local item that is `done` and holds a `running`
run, whoever minted it. Use the same cheap prefilter shape the fleet sweep uses (a `runs/` stat
before any parse), and run it in BOTH branches: with a mesh node id and without one. On a done item
the presence rule changes in one direction only: an owner with no presence record is no longer
hands-off; a fresh presence record still is. The heartbeat threshold (`work.loop.heartbeatMs`) still
gates, so a verify session that just accepted its item is safe.

The settle is unchanged: candidates go through `transitionStaleRunsReclaimed` and the one reclaim
edge. The rollback reactor already answers `rollback-not-applicable` for a `done` item, so its
status never moves; assert that rather than add a guard.

The doctor finding is a per-item warning, read only for `done` items with a `runs/` folder, so the
doctor's I/O on open items is unchanged.

## Verification step

On this MacBook, `aof work run-status 222 --json` shows run `20261207T135637180Z-0005` running,
parked since 2026-12-07, and `aof work doctor 222` names it. After install, the next ordinary
`aof work run-start` (the next phase this repository runs, not a hand-crafted one) must leave that
run `failed`/`runtime_offline` with a `reclaimedAt`, 222 still `done`, and doctor silent. Record the
before/after in the story's verification. If the run is still `running`, the sweep did not reach
done items, or node-7297's missing presence record still made it hands-off.

## Out of scope

- Settling an item's other runs from the move to `done` — rejected in ADR-003 Alternatives.
- A reclaim timer or daemon — 26/ADR-006 keeps reclaim on mint.
- Answering or editing the parked ask — the reclaim settles the run; the ask stays as history.
- Hand-editing 222's run record — the reclaim edge writes it.

## Known traps

- Do not run `aof work run-start` while developing against this checkout's live work tree: it is the
  very sweep under test and will reclaim 222's run before the manual check can record "before".
- Tests must set `AOF_GLOBAL_HOME` to a temp dir; presence records live under the global home.
