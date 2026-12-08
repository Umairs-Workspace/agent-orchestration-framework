---
type: story
number: 06
slug: run-spend-counts-each-message-once
title: "A run's recorded spend counts each message once"
parent: 225
status: done
owner: product-owner
created: 2026-12-08
updated: 2026-12-08
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/225_milestone_prompt-v2-parity/ARCHITECTURE.md#adr-003-aof-work-observe-splits-output-by-a-declared-tier-table-with-inline-work-in-its-own-bucket, wiki/work/225_milestone_prompt-v2-parity/stories/02_story_observe-splits-by-tier/EXAMPLES.md, wiki/work/TESTING.md, packages/execution/src/spend.mjs, packages/execution/src/runs.mjs, packages/core/src/application/bindings/run-spend-ingest.mjs, packages/execution/test/runs.test.mjs, packages/execution/test/run-store-spend.suite.mjs, test/run/run-spend-ingest.test.mjs, test/support/runtime-loop/fixture.mjs, test/store/cache-stable-launch.test.mjs, packages/work-loop/test/runtime/phases.suite.mjs]
files: [packages/execution/src/spend.mjs, test/run/run-spend-ingest.test.mjs]
---
# 06 · A run's recorded spend counts each message once

## User story

As the operator comparing version 1 with version 2, I want a run's recorded spend and cost to count
each message once, so that the per-phase cost `aof work observe` reports, and spike 226 reads, is the
cost of the run and not a multiple of it.

## Tasks

- [x] [00 · A run's spend is stamped from each message once](tasks/00_settle-counts-each-message-once.feature)
- [x] [01 · A run stamped before the fix keeps its numbers](tasks/01_stamped-records-keep-their-numbers.feature)

## Notes

- Raised 2026-12-08 at 225/02's Contract, by the operator's answer to `225/02 Q1`: a new story in this
  milestone, so 02 stays with the observe report.
- The defect. Claude Code writes one transcript row per content block, and every row of one message
  repeats that message's `usage`. The settle-time ingest (`packages/execution/src/spend.mjs`,
  `parseTranscriptText`) adds every row. Story 00's run records 80,019 output tokens and $5.66; its
  session's 101 rows hold 37 messages, about 23,960 output counted once each. Input and cache counts
  repeat the same way, so the cost is overstated too.
- Measured over 60 recent transcripts: rows sharing a `message.id` always carry identical usage, and
  every row with usage has an id. 225/02 uses the same rule for the observe report.
- `225/06 Q1` (answered 2026-12-08): run records already stamped keep their numbers. Only runs that
  settle after the fix count each message once, and nothing rewrites a stamped record (68/ADR-004).
  Spike 226 measures fresh runs, so it is unaffected; older reports stay overstated as history.
- Measured at Contract: one row per content block, each tool_use block written once, so tool calls are
  already right and only the usage sums and `turns` change. A recent session of this repo held 145 rows
  in 59 messages: 235,738 output by row against 60,169 by message.
- Changes nothing in the run record format and nothing in `aof work observe`.
- `reads:`/`files:` started from `aof graph impact` on `spend.mjs` (dependents: `runs.mjs`, the core
  binding, `runs.test.mjs`, the runtime-loop fixture). Contract added the two other suites that settle
  spend from a transcript (`cache-stable-launch`, the work-loop `phases` suite). Their fixtures carry
  no message id, so each row stays its own message and they should stay green unchanged.
- Shares no file with 02: the ingest is in `packages/execution`, the report in `packages/work`.

## Accept decision

**Accepted 2026-12-08 by `aof:verify 225`.** Every `@executable` scenario is green in `run-spend-ingest`. The `@manual` E2 was repeated at verify: a scratch run settled from a copy of transcript 8b19308b stamps 23,960 output, 37 turns, $2.0556 (`price-table-2026-08-v1`), as the build recorded. The recorded Important (the per-message rule in two homes) is a gap in `OUTCOME.md`. No retrospective: its one process slip is 225/04 R2, and its unattributed session is the known 210/02 R1 family. `aof work validate 225` PASS, `aof:validate 225` PASS; `aof work doctor 225` reports no `control-unresolved`. No code review was owed: `work.agents.codeReview` is not set, and no loop run built the change with code review on.
