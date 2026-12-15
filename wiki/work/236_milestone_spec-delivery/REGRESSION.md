<!-- The regression gate's evidence (96/ADR-008). Appended by the gate command; never hand-written. -->
# Regression gate

## Gate runs

One row per gate run, appended by `aof work regression-gate <ref>`. A rerun APPENDS: the newest row is the one
the accept door reads, and the earlier rows are the milestone's history. A row whose commit,
instant, scope or result is missing makes this document UNREADABLE rather than green — repair it
by hand rather than deleting the row, because a row nobody can read and a gate nobody ran are the
same fact. A `override` row is a recorded reason for accepting WITHOUT a green gate
(ADR-008 §4), never a gate result.

| commit | instant | scope | result | detail |
|---|---|---|---|---|
| bd6d8f5a3c9e9ccbbe7d8289c4ce60f83b4c87aa | 2026-12-15T21:24:08.693Z | all | not-finished | not finished: the gate's own 120-minute deadline expired · sharded · 120.0 min |
| f03ba35ecc1d646b9335ff7711d209793d392a5f | 2026-12-15T22:13:00.802Z | targeted | green | content ec3c4444165ac0906f44208d68648a49b0eece05 · 40 required suites · 20261215T215450265Z-1724ac58f30b-54900 (147 passes), 20261215T220947954Z-1724ac58f30b-81117 (300 passes), 20261215T221018193Z-1724ac58f30b-11792 (146 passes), 20261215T221126253Z-1724ac58f30b-12181 (157 passes), 20261215T221248878Z-1724ac58f30b-13326 (18 passes) |
