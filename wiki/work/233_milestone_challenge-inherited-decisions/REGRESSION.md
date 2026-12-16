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
| cc309dadfa50d78b559958e7f9c0126bb1e52519 | 2026-12-16T22:05:05.221Z | targeted | green | content 4ce2e1163f3a76e950d275bf5890107e0a1f39d8 · 181 required suites · 20261216T215845190Z-f3a25d1feb09-93526 (761 passes in run, local), 20261216T220302716Z-f3a25d1feb09-10445 (314 passes in run, local), 20261216T215909903Z-f3a25d1feb09-4254 (822 passes in run, local), 20261216T220217075Z-f3a25d1feb09-6279 (14 passes in run, local), 20261216T220117569Z-f3a25d1feb09-73038 (156 passes in run, local), 20261216T215551302Z-f3a25d1feb09-93522 (76 passes in run, local), 20261216T220246333Z-f3a25d1feb09-79122 (234 passes in run, local), 20261216T220006618Z-f3a25d1feb09-67354 (114 passes in run, local), 20261216T220200129Z-f3a25d1feb09-40025 (495 passes in run, local), 20261216T215739695Z-f3a25d1feb09-93524 (268 passes in run, local), 20261216T215839535Z-f3a25d1feb09-93527 (87 passes in run, local), 20261216T220459591Z-f3a25d1feb09-6291 (98 passes in run, local), 20261216T220058012Z-f3a25d1feb09-60491 (33 passes in run, local), 20261216T220200383Z-f3a25d1feb09-61291 (466 passes in run, local) |
