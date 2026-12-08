# 02 · The cost report counts a build helper's code as build — build plan

## Mechanism

Everything hangs off `observe.mjs`'s transcript pass and its `tokenSplit`. Two changes in the
miner, one in the split, one in the report.

1. **One count per message.** `analyzeTranscript` keys its usage sums and `turns` by
   `message.id` (a row with no id stands alone). The same per-message reader serves the new
   main-thread pass, so agents and inline are counted by one rule.
2. **Inline.** A new main-thread pass reads, for each non-Codex run on the target items, the
   session the run record names (`<projectsDir>/<sessionId>.jsonl`), skips sidechain rows, and
   counts each message whose timestamp falls inside that run's `[createdAt, updatedAt]` (open-ended
   while `state` is still `running`). Messages are collected into one set per session across all
   target runs, so two runs sharing a session count each message once (E6). A run with no
   `sessionId`, or whose transcript is missing, increments an "unmeasured" count instead.
   It does not depend on `firsts.length`: today the session pass runs only when agents exist.
3. **The table.** Replace `BUILD_ROLES` with one frozen tier table, agent type → `build` |
   `governance`. Keep `BUILD_ROLES` exported, derived from the table, because the binding and two
   test suites destructure it. Anything not in the table is `unattributed`.
4. **Split and report.** `tokenSplit(agents, { inlineOut, inlineUnmeasuredRuns })` returns the old
   keys (with `governancePct` over build plus governance, `null` when both are 0) plus
   `unattributedOut`, `inlineOut`, `inlineUnmeasuredRuns` and `totalOut` over everything. The report
   section renders whenever any of the four buckets is non-zero, says the percentages exclude inline
   and unattributed, and shows those two with their share of all output.

Follow the existing style: pure analysers over text, with the I/O in `observeMilestone`.

## Verification step

Run `aof work observe 225/00 --json` on this MacBook (task 02's `@manual`, E9). Story 00 was a solo
session with no subagents, so today its report has no split section at all. After the build,
`tokenSplit.inlineOut` should be about 23,960, not about 82,000. About 82,000 means the per-message
rule was skipped, and 0 or missing means the run-record session join was not wired. Record the
numbers in `VERIFICATION.md`.

## Out of scope

- Run records' `spend` and cost (`packages/execution/src/spend.mjs`). That is 225/06's, per `225/02 Q1`.
- Splitting inline work by phase. ADR-003 rejected it for this milestone.
- The observe command's prose. It is in the version 1 golden baselines.

## Known traps

- The tier-table control (task 00) must list every agent the bundle installs at both versions.
  Read them from the loaded bundle at version 1 and at `{ version: "2" }`. A hand list will drift.
- `buildSessionItemIndex` maps one session to one item, and the last run read wins. Do not use it
  for inline. Read each target run's own `sessionId`, or E6 gives one story nothing.
- Snapshots are append-only (`acd-observe-snapshots-append-only`). New JSON keys go beside the old
  ones, and no old key changes type except `summary.governancePct`, which may now be `null`.
