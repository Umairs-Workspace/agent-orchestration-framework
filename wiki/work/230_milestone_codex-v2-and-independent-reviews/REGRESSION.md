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
| 3c5fd59664d2af0e321a7cd1d4a1eb57ba616e49 | 2026-12-13T23:01:03.225Z | all | not-finished | not finished: the gate's own 120-minute deadline expired · sharded · 120.0 min |
| 6e741f12820ba84cd4cc46eca1b01f7cda33c812 | 2026-12-14T18:03:07.468Z | all | red | the runner exited with no verdict and enumerated no failure · sharded --jobs 12 · 12.7 min |
