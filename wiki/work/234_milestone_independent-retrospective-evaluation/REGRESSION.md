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
| 41ff426235b4ae2d298518c319113e5457263eaa | 2026-12-17T00:40:10.801Z | targeted | green | content 17fa8bd91ed1a18e0807eab26895a3f33c5b624c · 108 required suites · 20261217T003620470Z-c7bc4e304911-26131 (615 passes in run, local), 20261217T003848291Z-c7bc4e304911-47484 (143 passes in run, local), 20261217T003742664Z-c7bc4e304911-45190 (36 passes in run, local), 20261217T003744508Z-c7bc4e304911-39548 (277 passes in run, local), 20261217T003956816Z-c7bc4e304911-65710 (92 passes in run, local), 20261217T003538547Z-c7bc4e304911-26134 (213 passes in run, local), 20261217T003753431Z-c7bc4e304911-43211 (52 passes in run, local), 20261217T003723050Z-c7bc4e304911-42409 (36 passes in run, local), 20261217T003949542Z-c7bc4e304911-26129 (344 passes in run, local), 20261217T003703104Z-c7bc4e304911-26133 (286 passes in run, local) |
