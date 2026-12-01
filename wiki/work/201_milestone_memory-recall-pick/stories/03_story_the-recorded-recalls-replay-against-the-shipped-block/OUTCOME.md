# 201/03 · The recorded recalls replay against the shipped block — Outcome

## Delivered

### A replay of the recorded recalls
`node scripts/memory-recall-replay.mjs [--sample 40] [--seed 177] [--edge <edge>]` replays a seeded sample of a project's recorded block recalls, once with the pick off and once as shipped, has a blind judge (default `opus`) grade every record either block showed 0, 1 or 2, and writes one report with 177's columns and a `direction:` line; it writes no ledger and no index, and exits 0 holds, 1 does not hold, 2 unreadable, 3 refused.

## Assumptions

- **The index as it stands** — both blocks are built over today's index, not the one each recall was asked against.

## Gaps

### The recorded outcome of a recall's pick
- **Status:** open
- **Discharge condition:** chore `recall-pick-follow-ups` records the pick's outcome on each ledger row and the replay reports it.
The replay can compare only what it rebuilds: a recorded row does not say whether its block was picked, degraded or empty (201/F-06).
