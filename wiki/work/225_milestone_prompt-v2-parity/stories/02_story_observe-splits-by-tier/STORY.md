---
type: story
number: 02
slug: observe-splits-by-tier
title: "The cost report counts a build helper's code as build"
parent: 225
status: done
adrs: [ADR-003]
owner: product-owner
created: 2026-12-08
updated: 2026-12-08
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/225_milestone_prompt-v2-parity/ARCHITECTURE.md#adr-003-aof-work-observe-splits-output-by-a-declared-tier-table-with-inline-work-in-its-own-bucket, wiki/work/226_spike_prompt-v2-earns-the-default/SPIKE.md, wiki/work/TESTING.md, packages/work/src/observe.mjs, packages/core/src/application/bindings/work/observe.mjs, packages/work/test/observation.test.mjs, packages/work/test/support/observer-services.mjs, packages/work/test/work-observe-snapshots.suite.mjs, test/work/lifecycle/work-observe.test.mjs, test/arch/audit/acd-observe-attribution-by-join.test.mjs, test/arch/audit/acd-observe-snapshots-append-only.test.mjs, packages/acd/assets/commands/observe.md, packages/acd/assets/bundle.json, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/agents/aof-helper-light.md, packages/acd/assets/v2/agents/aof-helper-standard.md, packages/acd/assets/v2/agents/aof-judge.md]
files: [packages/work/src/observe.mjs, test/work/lifecycle/work-observe.test.mjs, packages/work/test/observation.test.mjs, test/work/lifecycle/work-observe-tiers.test.mjs, test/work/lifecycle/index.mjs]
---
# 02 · The cost report counts a build helper's code as build

## User story

As the operator comparing version 1 with version 2, I want `aof work observe` to count code written
by a build helper as build, a judge's review as governance, and the session's own work as its own
line, so that the build-versus-governance split the spike relies on describes what actually happened.

## Tasks

- [x] [00 · A declared tier table splits agent output into build, governance and unattributed](tasks/00_a-tier-table-splits-agent-output.feature)
- [x] [01 · The session's own output is reported as inline, unsplit](tasks/01_inline-output-is-its-own-line.feature)
- [x] [02 · The report counts each message once](tasks/02_each-message-is-counted-once.feature)

## Notes

- ADR-003 decides the buckets: build, governance, unattributed, and inline (unsplit). Percentages
  are taken over build plus governance.
- The inline bucket needs the session's own output tokens. Checked at Contract: the main-thread rows
  carry `message.usage`, but `analyzeSessionThread` reads none of it, and the session list it is
  handed today comes from the subagent scan, so a solo session with no subagents is never read.
  Inline reads the sessions the item's own run records name, inside each run's start and end
  (`createdAt` to `updatedAt`, or to the transcript's end while the run is still running).
- **Amendment at Contract, raised here (2026-12-08):** Claude Code writes one row per content block
  and repeats the message's `usage` on every row, and `analyzeTranscript` adds every row. Agent output
  is overcounted 2 to 5 times today (four recent subagent transcripts: 6,730 vs 3,529; 41,172 vs
  18,779; 92,109 vs 18,339; 59,202 vs 16,321). Over 60 recent transcripts, rows sharing a
  `message.id` always carry identical usage. Inline counted per message beside agents counted per row
  would make the comparison the spike makes meaningless, so this story counts each message once for
  both (R4, task 02). ADR-003 §6 records it.
- `225/02 Q1` (answered 2026-12-08): run records' spend and cost overcount the same way, and the
  report's per-phase table reads them. That fix is story 225/06's. This story rewrites no run record
  and changes nothing in `packages/execution` (E10).
- The command text (`packages/acd/assets/commands/observe.md`) is not edited: it is in the version 1
  golden baselines, and its one line on `tokenSplit` stays true.
- Shares no file with any sibling story, so it can be built in parallel.

## Accept decision

**Accepted 2026-12-08 by `aof:verify 225`.** Every `@executable` scenario is green in `work-observe-tiers` (milestone `VERIFICATION.md`). The `@manual` E9 was run at verify: 21,420 inline output, the 32 messages inside the run's window, recounted independently from the transcript. E9's first figure contradicted R3 and was corrected (F-02, PO ruling: R3 stands). Its suite raised `test/work/lifecycle`'s budget 11 -> 12, with a reason (F-03). Recorded Nit on core's assembled observer stays recorded. Outcome in `OUTCOME.md`, lessons R1 and R2 in `RETROSPECTIVE.md`. `aof work validate 225` PASS, `aof:validate 225` PASS; `aof work doctor 225` reports no `control-unresolved`. No code review was owed: `work.agents.codeReview` is not set, and no loop run built the change with code review on.
