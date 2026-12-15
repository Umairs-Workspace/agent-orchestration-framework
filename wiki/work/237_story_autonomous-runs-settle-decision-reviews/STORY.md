---
type: story
number: 237
slug: autonomous-runs-settle-decision-reviews
title: "An autonomous run revises challenged decisions itself, and every halt names a command that works"
status: not-started
owner: product-owner
created: 2026-12-15
updated: 2026-12-15
schema: 1
aofVersion: 0.1.0
---
# 237 · An autonomous run revises challenged decisions itself, and every halt names a command that works

## User story

As **the operator who starts work with `aof work start <ref> --autonomous` and walks away**,
I want **a decision reviewer's finding sent back to refine and re-reviewed without me, and any halt to
name a command that actually continues the run**,
so that **an autonomous run stops only for an answer that accepts a risk, and I never meet a
"no start to resume" refusal after following the loop's own advice.**

## Tasks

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
