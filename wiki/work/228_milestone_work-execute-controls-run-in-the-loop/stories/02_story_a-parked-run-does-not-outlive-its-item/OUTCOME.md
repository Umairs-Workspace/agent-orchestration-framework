# 228/02 · A parked run does not outlive its accepted item — Outcome

## Delivered

### Reclaim reaches a parked run on an accepted item
The stale-run scan exempts a run parked on an open question only while its item is not `done`. On a `done` item, the run is a reclaim candidate like any other stale run.

### Run-start sweeps accepted items
Every `aof work run-start` sweeps `done` items in this workspace that still hold a `running` run, and closes each as `failed runtime_offline` with `reclaimedAt` set, leaving the item's status untouched.

### Doctor names a run left on an accepted item
`aof work doctor` reports a `running` run on a `done` item as a finding that names the run.
