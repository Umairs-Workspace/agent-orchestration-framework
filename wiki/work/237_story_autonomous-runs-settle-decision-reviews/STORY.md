---
type: story
number: 237
slug: autonomous-runs-settle-decision-reviews
title: "An autonomous run revises challenged decisions itself, and every halt names a command that works"
status: done
owner: product-owner
created: 2026-12-15
updated: 2026-12-15
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/237_story_autonomous-runs-settle-decision-reviews/DECISIONS.md, wiki/work/237_story_autonomous-runs-settle-decision-reviews/EXAMPLES.md, wiki/work/237_story_autonomous-runs-settle-decision-reviews/ARCHITECTURE.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-004-pause-refinement-at-a-durable-boundary, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-007-recover-on-the-owning-item-and-settle-answers-once, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-009-separate-review-evidence-from-the-launch-prompt, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-010-match-a-kept-concern-independently-of-its-question, wiki/work/230_milestone_codex-v2-and-independent-reviews/VERIFICATION.md#findings, packages/work-loop/src/decision-review/coordinator.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/stop.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/phase-loops.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/ask-request.mjs, packages/work/src/plan-store.mjs, packages/work/src/decision-review.mjs, packages/work/src/phase-brief.mjs, packages/work/src/effects.mjs, packages/work/src/commands/resume.mjs, packages/work/src/commands/questions.mjs, packages/work/src/commands/run-start.mjs, packages/core/src/application/bindings/commands/start.mjs, packages/core/src/application/bindings/commands/loop.mjs, test/loop/review-stays-cold.test.mjs, test/loop/plan/work-stop-resume.test.mjs, test/loop/loop-command-resume.test.mjs, test/loop/loop-command-refusals.test.mjs, test/arch/loop/acd-loop-ask-single-home.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs, packages/work/test/work-questions.suite.mjs]
files: [packages/work-loop/src/decision-review/coordinator.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/drive.mjs, packages/work/src/plan-store.mjs, packages/work/src/phase-brief.mjs, test/loop/review-stays-cold.test.mjs, test/loop/plan/work-stop-resume.test.mjs, test/loop/loop-command-resume.test.mjs, test/arch/loop/acd-loop-ask-single-home.test.mjs, packages/work/test/work-questions.suite.mjs, wiki/work/237_story_autonomous-runs-settle-decision-reviews/VERIFICATION.md]
---
# 237 · An autonomous run revises challenged decisions itself, and every halt names a command that works

## User story

As **the operator who starts work with `aof work start <ref> --autonomous` and walks away**,
I want **a decision reviewer's finding sent back to refine and re-reviewed without me, and any halt to
name a command that actually continues the run**,
so that **an autonomous run stops only for an answer that accepts a risk, and I never meet a
"no start to resume" refusal after following the loop's own advice.**

## Tasks

- [x] `tasks/00_an-autonomous-run-returns-its-findings.feature` — An autonomous loop returns each finding to refine, and keep and skip stay the operator's (F-49)
- [x] `tasks/01_attempts-span-autonomous-revisions.feature` — One attempt budget spans the revisions an autonomous run returns, and exhaustion parks the last finding (F-49)
- [ ] `tasks/02_resume-after-any-halt.feature` — The loop records its declaration at start, so `aof work resume` works after any halt (F-48)
- [x] `tasks/03_show-a-parked-finding-once.feature` — A halt prints a parked finding once, labelled, with its answer commands

## Notes

Raised by the first live use of 230's delivery on another project (2026-12-15, milestone 406 of
voice-vox-web), recorded as m230/F-48 and m230/F-49 in
[230's verification](../230_milestone_codex-v2-and-independent-reviews/VERIFICATION.md#findings).

- **m230/F-49 — autonomous runs halt on a decision finding.** Under `--autonomous` the loop parks each
  decision finding for the operator and halts `decision-review-missing`. 230 ADR-007 and ADR-009 keep
  every disposition with the operator, and the F-16 guard stops a loop session from answering.
  Proposal: an autonomous run disposes of a finding as `return`, with the finding as refine's brief,
  then re-reviews within the step's attempt budget. `keep` and a reasoned skip stay with the operator,
  because each accepts a risk, so F-16's guard on them is unchanged. A refine decision must supersede
  ADR-007's and ADR-009's operator-only disposition for `return` first. Discharge: an autonomous run
  reaches build after a returned and revised decision with no operator input, and stops only when
  the attempts are spent.
- **m230/F-48 — a halt before the first phase run cannot be resumed.** The loop writes its declaration
  on the first phase run it drives. A halt at the decision gate, before refine has a run, leaves none,
  yet the halt line and the decision answer both print `aof work resume <ref>`, which refuses
  `resume-not-started`. Discharge: the loop records its declaration when it starts, so `aof work
  resume <ref>` continues with the original flags after any halt, or every message names the exact
  `aof work start` line to re-run.
- The halt output also printed the parked finding twice, split across bare lines. Show the question
  once, with its answer commands.
- **Refined 2026-12-15.** The refine decisions are D1 to D5 in [DECISIONS.md](DECISIONS.md). D1
  supersedes the operator-only disposition of `return` in m230/ADR-007 and m230/ADR-009, for
  `--autonomous` loops only. F-48 is fixed at its cause: the loop records its declaration when it
  starts (D4), and the halt and answer messages keep naming `aof work resume <ref>`.
