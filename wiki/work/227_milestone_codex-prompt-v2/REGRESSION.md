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
| 2519b8c3f0f2d22bd7390c9bf2e1fcca33ea2e4c | 2026-12-09T08:42:02.070Z | all | red | arch/119 FF-11904: the real src/ and test/ trees are inside every declared ceiling, and the table and the tree agree in BOTH directions, arch/119 FF-11904: the ceiling EQUALS the delivered count in every row — every allowance is declared, every one is zero, and every row states what the next growth should do instead, arch/119 FF-11904: the detector FIRES on a synthesized sibling in a budgeted layer, and is quiet on the clean listing in the same lane — with nothing written to disk, arch/119 FF-11904: a renamed budgeted directory REDS its row rather than emptying it, and a shrunk layer must lower its row, arch/119 FF-11904: an unentered layer and an exemption that has outgrown its claim both fire on the shipped detector, 138/00 task01 — terminal exemptions remain declared; 154/04 adds one owned Codex settings module without allowance, arch/124/02 FF-12405 leg 10 (task 03): no new parity control is added, and every file this change lands is line-ending-pinned, bundle-ask (unnumbered): the two bundle files that restate the seven columns each say who fills the `id` column, and when · not isolated: 201/03 task 02 outline · a judge that cannot answer does not pass for a grade — the judge grades only some of the records it was asked about for 3 of 40 recalls: those 3 are reported as ungraded and left out of every average, and the report says 37 recalls were graded, 154/11 D-05 — Windows pipe refusal preserves bounded file capture: exit, 81/00 a runner that outlasts the derived deadline is killed and graded, not reaped · sharded · 34.9 min |
| bb3fabe7a8fe99f2a48ec9478ce97bb5e288b11f | 2026-12-09T09:13:51.424Z | all | green | not isolated: 201/03 task 02 outline · a judge that cannot answer does not pass for a grade — the judge answers with no grades in it for 3 of 40 recalls: those 3 are reported as ungraded and left out of every average, and the report says 37 recalls were graded, 154/11 D-05 — Windows pipe refusal preserves bounded file capture: exit · sharded · 31.0 min |
