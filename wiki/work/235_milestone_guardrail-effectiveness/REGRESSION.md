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
| 668fdbf4ec5f4a0df1f374030cf1ddd53d1f9748 | 2026-12-17T08:52:46.964Z | targeted | green | content 4dab3175b43d6994cb8e75d9fee39162a42ec5a8 · 114 required suites · 20261217T084758472Z-90e4fe7811d1-90722 (398 passes in run, local), 20261217T085155326Z-90e4fe7811d1-18403 (265 passes in run, local), 20261217T085219282Z-90e4fe7811d1-41399 (71 passes in run, local), 20261217T085034930Z-90e4fe7811d1-36546 (230 passes in run, local), 20261217T084953919Z-90e4fe7811d1-26532 (92 passes in run, local), 20261217T085005683Z-90e4fe7811d1-7416 (152 passes in run, local), 20261217T085232963Z-90e4fe7811d1-37090 (51 passes in run, local), 20261217T084943285Z-90e4fe7811d1-23379 (16 passes in run, local), 20261217T084901173Z-90e4fe7811d1-90723 (146 passes in run, local), 20261217T085027666Z-90e4fe7811d1-90716 (149 passes in run, local), 20261217T085139282Z-90e4fe7811d1-31921 (181 passes in run, local), 20261217T084935229Z-90e4fe7811d1-2086 (105 passes in run, local), 20261217T084922298Z-90e4fe7811d1-90720 (33 passes in run, local), 20261217T085031084Z-90e4fe7811d1-90714 (201 passes in run, local), 20261217T084835148Z-90e4fe7811d1-90718 (130 passes in run, local) |
