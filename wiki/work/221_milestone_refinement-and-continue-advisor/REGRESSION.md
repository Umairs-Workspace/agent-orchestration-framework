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
| d1fb7849e0c39ccd69c7d68a7cde2b290ab6955c | 2026-12-06T20:38:25.140Z | override | override | Operator directed focused sign-off and no whole-tree gate for this localized milestone (2026-12-06). In its place: 170 suites selected from the 221 change set by aof test --suggest, plus the test/arch session, command, bundle and practices controls, 38 further arch cases, the native suites, both FF red probes and an 8-cell live provider matrix. All are green after F-02's FF-16004 ceiling fix; that red came from story 220 and was there before 221. 11 worktree-only cases went green once apps/ui/dist was present. |
