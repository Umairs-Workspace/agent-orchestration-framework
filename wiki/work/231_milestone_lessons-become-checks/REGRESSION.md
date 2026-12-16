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
| 78ed4e98c31a6f74a84353b3d5968a244455fcaa | 2026-12-16T08:24:33.135Z | targeted | green | content b9b44ffc1666aad8ac10fff13f39749227b2e263 · 23 required suites · 20261216T082244892Z-47e3e285d80d-23652 (105 passes in run, local), 20261216T082353847Z-47e3e285d80d-23650 (74 passes in run, local), 20261216T082225339Z-47e3e285d80d-23646 (10 passes in run, local), 20261216T082412718Z-47e3e285d80d-23648 (124 passes in run, local) |
