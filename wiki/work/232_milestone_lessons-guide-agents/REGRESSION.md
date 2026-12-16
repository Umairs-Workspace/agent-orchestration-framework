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
| 8bcc7064f7229394f90c2c17d942bb97a3def7fe | 2026-12-16T20:07:08.698Z | targeted | green | content e4a41157c9fde98db84c601e40d67cae1c9eaff8 · 79 required suites · 20261216T200503965Z-b2042603e6b8-80851 (330 passes in run, local), 20261216T194152015Z-b2042603e6b8-94184 (165 passes in run, local), 20261216T193747694Z-b2042603e6b8-93817 (2 passes in run, local), 20261216T194729039Z-b2042603e6b8-25639 (104 passes in run, local), 20261216T200154252Z-b2042603e6b8-27679 (125 passes in run, local), 20261216T195348022Z-b2042603e6b8-25637 (32 passes in run, local), 20261216T194855777Z-b2042603e6b8-25638 (164 passes in run, local), 20261216T200343078Z-b2042603e6b8-80483 (355 passes in run, local), 20261216T200138751Z-b2042603e6b8-27680 (346 passes in run, local) |
