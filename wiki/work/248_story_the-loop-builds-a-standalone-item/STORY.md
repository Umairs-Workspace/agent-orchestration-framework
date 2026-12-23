---
type: story
number: 248
slug: the-loop-builds-a-standalone-item
title: "The loop builds a standalone item, and never says done while an item in its scope is not"
status: in-progress
owner: product-owner
created: 2026-12-22
updated: 2026-12-22
schema: 1
aofVersion: 0.1.0
reads: [packages/work/src/readiness.mjs, packages/work/src/commands/next.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/src/commands/loop.mjs]
files: [packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/wave.mjs, packages/work-loop/test/work-loop-stop-set.suite.mjs, packages/work/src/commands/next.mjs, packages/work/src/readiness.mjs, packages/work/test/work-next.suite.mjs, test/arch/assignment/acd-assignment-resolves-to-a-loop-call.test.mjs, test/arch/loop/acd-cap-exhaustion-returns-to-the-plan.test.mjs, test/arch/loop/acd-loop-ask-waits-in-place.test.mjs, test/arch/loop/acd-loop-probe-contract.test.mjs, test/fixtures/application/command-inventory.json, test/loop/loop-command-reconcile.test.mjs, test/loop/loop-command-stops.test.mjs, test/loop/loop-only-fail-redrives.test.mjs, test/loop/plan/index.mjs, test/mesh/assignment/mesh-assignment-loop-directive.test.mjs, test/loop/plan/loop-standalone-item.test.mjs]
---
# 248 · The loop builds a standalone item, and never says done while an item in its scope is not

## User story

As **the operator who hands one item to the loop and walks away**,
I want **a story, chore or spike with no milestone to be built and verified like any other work, and
"done" to mean the item is done**,
so that **I can trust the loop's answer without reading the diff, on this machine or on one that is about
to be destroyed.**

## Tasks

- [x] `tasks/00_a-named-standalone-story-is-offered.feature` — `aof work next <ref>` offers a standalone story when the scope names it
- [x] `tasks/01_the-loop-builds-it-and-tells-the-truth.feature` — The loop builds and verifies a standalone item in the main checkout, and halts rather than say done over an unfinished one

## Notes

From spike 245 (Finding 2): `aof work start 245 --autonomous` refined the story, built nothing, printed
"loop done" and exited 0.

Two causes, both from treating a standalone item as if a milestone stood above it:

- `next` walks milestones, uat sessions, spikes and chores. A standalone story is none of these, so a scope
  naming one answered "everything is done", and the loop believed it.
- Under `work.loop.concurrency: refine_first` a wave records its own run on the milestone and builds each
  story in a lane. A standalone item is its own "milestone", so its lane was refused as a duplicate run.
  Measured on a chore at `a8631a69`: `lane-open-failed`, nothing built.

A standalone item has nothing to run beside, so it builds in the main checkout, as a spec milestone does.

**Not changed:** `aof work next` with no scope still does not offer standalone stories. Every project's
unscoped answer would change, and nothing here needs it.
