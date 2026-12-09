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
| 6e91e3094a45fba6925fff862de4540dc554f48a | 2026-12-09T00:28:21.882Z | all | green | not isolated: 201/03 task 01 outline · what a row reports — the stand-in picks 5 cards for 4 and none for 6 for an edge's 10 replayed recalls: 2.00 records per recall for the shipped block, 6 empty shipped blocks and 0 degraded recalls, 201/03 task 02 outline · a judge that cannot answer does not pass for a grade — the judge does not answer in time for 3 of 40 recalls: those 3 are reported as ungraded and left out of every average, and the report says 37 recalls were graded, 201/03 task 02 outline · a judge that cannot answer does not pass for a grade — the judge grades only some of the records it was asked about for 3 of 40 recalls: those 3 are reported as ungraded and left out of every average, and the report says 37 recalls were graded, mesh-ui-global-scope/00 `aof mesh ui` starts the global mesh view by default (no workspace required, scope=global in the announced URL), mesh-ui-global-scope/00 `aof mesh ui --local` starts the current-workspace filtered view, passing projectDir and printing Project:, application/registration and CLI help start no process, listener, network request or native PTY and read no credential environment variables, work-ui-verb-rename/00 aof work ui --port binds the chosen free port on 127.0.0.1, 154/07 task00 — spawned loop CLI consumes handoff through its configured resolver and refuses an empty envelope, FF-16016 160/13 [outline] A shard argument the runner refuses (4 rows), work-ui-fleet-origin/01 a standalone `aof work ui` serves the resolved fleet origin and names it "default" · sharded · 54.3 min |
