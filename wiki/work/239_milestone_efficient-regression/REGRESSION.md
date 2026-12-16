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
| cbf555076b83687a06a4d47858c2a0f819a5c918 | 2026-12-16T01:07:48.976Z | targeted | green | content d5a76542f233f5fdbd0b255c12ca6329c65ebbb8 · 44 required suites · 20261216T010156323Z-07da5462170b-86269 (140 passes in run, local), 20261216T010612613Z-07da5462170b-10592 (9 passes in run, local), 20261216T010357277Z-07da5462170b-78008 (25 passes in run, local), 20261216T010354777Z-07da5462170b-78006 (39 passes in run, local), 20261216T010538513Z-07da5462170b-5082 (26 passes in run, local), 20261216T010558352Z-07da5462170b-5324 (53 passes in run, local), 20261216T010627127Z-07da5462170b-4102 (135 passes in run, local), 20261216T010435852Z-07da5462170b-78007 (72 passes in run, local), 20261216T010721563Z-07da5462170b-2822 (244 passes in run, local), 20261216T010624306Z-07da5462170b-4087 (67 passes in run, local) |
