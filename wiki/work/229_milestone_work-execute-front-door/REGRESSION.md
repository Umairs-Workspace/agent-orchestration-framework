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
| b965b1ff5b3525c21f0f128766ec94dcb1c27130 | 2026-12-13T13:48:27.472Z | all | red | asset-base-seam/01 with the SEA sentinel on, the seam resolves the packaged base for a nested bundle member, work-store/208-01 assembled diagram planning reads selected driver and children, loop-ready/01 every base pass-fail combination keeps applicable at four, 131/01 task04 — asks is assigned on a run record only by run-store.mjs, and only in its five homes · not isolated: 201/03 task 02 outline · a judge that cannot answer does not pass for a grade — the judge does not answer in time for 3 of 40 recalls: those 3 are reported as ungraded and left out of every average, and the report says 37 recalls were graded, test/arch/store/acd-stream-reindex-cascade.test.mjs: executed 0 of 4 assigned cases · sharded · 49.2 min |
| b4dbca99f624994e5f8dc78f4b3b72d81bf36c6c | 2026-12-13T13:53:21.896Z | override | override | Gate ran once at b965b1ff (2026-12-13, 49.2 min, sharded, clean detached worktree): red on 4 cases (asset-base-seam/01 reading the deleted autonomous.md, work-store/208-01 drawing the retired loop subject, loop-ready/01 setting the renamed work.autonomous key, 131/01's run-store control reading the fuse's asks parameter), all fixed at b4dbca99 and green by file (109 cases). Not re-run under the operator's standing rule; see VERIFICATION F-11. (overrides the red row b965b1ff5b3525c21f0f128766ec94dcb1c27130) |
