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
| 6a96e7203ce7f5cc40c3081bfda7cc7112cefe45 | 2026-12-11T19:40:26.768Z | all | red | 141/03 the renders, the manifest and the lock agree with the source, command-core/workspace packages pass their package-local suites, workspace-boundaries/all actual owners are scanned and every owned array case is registered exactly once · sharded · 32.1 min |
| 424c2624d509e8fb061de96feff6bc6ffae81f08 | 2026-12-11T19:56:24.358Z | override | override | Gate ran once at 6a96e720 (2026-12-11, 32.1 min): red on 3 cases (workspace-boundaries runtime-audit stamp, @aof/work status-gate fixture, 141/03 v1-vs-v2 render premise), all fixed at ded96e99 and green by suite (84 cases + @aof/work native). Not re-run under the operator's standing rule; see VERIFICATION.md ## Regression gate. (overrides the red row 6a96e7203ce7f5cc40c3081bfda7cc7112cefe45) |
