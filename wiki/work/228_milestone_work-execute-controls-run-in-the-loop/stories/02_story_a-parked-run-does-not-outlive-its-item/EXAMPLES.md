# 228/02 · A parked run does not outlive its accepted item — example map

## R1 · On an accepted item, a parked run is judged on staleness like any other run
- E1 · Item 222 is done; its verify run 20261207T135637180Z-0005 has been parked on an unanswered ask since 2026-12-07T13:59:31Z; on 2026-12-10, with a 30-minute heartbeat threshold, the stale-run scan reclaims it as failed with runtime_offline and a reclaimedAt, and 222 stays done [proposed]
- E2 · A verify run parked for 3 days on an item still in-review is left running, byte-unchanged [proposed]
- E3 · A verify session moved its item to done 5 minutes ago and its run last beat 5 minutes ago; with a 30-minute threshold the run is left running, so the session can still complete it [proposed]

## R2 · The run-start sweep reaches every accepted item that holds a running run
- E4 · A run-start on 228 from node-6eb3 reclaims 222's stale node-7297 run, although node-7297 has no presence record on this node [proposed]
- E5 · A done item holds a stale running run from a node whose presence record beat 1 minute ago: the run is left running [proposed]
- E6 · An in-progress item holds a stale running run from node-7297, which has no presence record here: still hands off, the run is left running [proposed]

## R3 · Doctor names an accepted item that still holds a running run
- E7 · Before any mint reclaims it, `aof work doctor 222` warns, naming run 20261207T135637180Z-0005 [proposed]
- E8 · Once the run is reclaimed, `aof work doctor 222` no longer reports it [proposed]

## Questions
- Q1 · technical · defaulted ADR-003 · Does the done-item sweep also run on an install with no mesh node id? Yes: the single-node branch visits done items holding a running run as well, with the same staleness rule.
- Q2 · technical · defaulted ADR-003 · Do the loop's and `aof work resume`'s scans get the narrowed exemption too? Yes: the exemption lives in the one stale-run scan, so every caller of it gets the same rule.
- Q3 · technical · defaulted ADR-003 · Which code and severity does the doctor finding carry? A warning, code `run-open-on-done-item`, one per run, read only for done items that hold a `runs/` folder.
