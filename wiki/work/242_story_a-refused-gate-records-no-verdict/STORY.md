---
type: story
number: 242
slug: a-refused-gate-records-no-verdict
title: "A gate the runner refuses to start records no verdict, and a gate naming no failure never hides a named pass"
status: in-progress
owner: product-owner
created: 2026-12-22
updated: 2026-12-22
schema: 1
aofVersion: 0.1.0
reads: [packages/work/src/commands/regression-gate.mjs, packages/work/src/testing/evidence.mjs, packages/work/src/regression-record.mjs, test/run/regression-gate.test.mjs]
files: [packages/work/src/commands/regression-gate.mjs, packages/work/src/testing/evidence.mjs, test/run/regression-gate.test.mjs]
---
# 242 · A gate the runner refuses to start records no verdict, and a gate naming no failure never hides a named pass

## User story

As **the operator who resumes a regression gate that stopped part way**,
I want **a gate program's refusal to start (a busy host, say) to record nothing, and a gate record that
names no failing case never to replace a green named run on the same content**,
so that **the `not-finished` run stays resumable and its finished units are not lost, and a green
preflight is never rerun because a gate that answered nothing stood in front of it.**

## Tasks

- [x] `tasks/00_a-refused-gate-records-nothing.feature` — A runner's refusal to start writes no row and no test record; a gate record naming no failing case never supersedes a named green run

## Notes

Assimilated (`aof:assimilate-code`, 2026-12-22) from work done on 2026-12-21. Raised by
ai-workforce-platform milestone 22: `aof work regression-gate 22 --resume` ran straight after a
`not-finished` row (194 of 222 units done, no failures). The project's runner refused on the VM's load
by printing `not ok - test-gate: <reason>` and exiting 1, so the gate wrote a `red` row (burying the
resumable one), and its test record became every suite's latest run, which superseded a green
preflight and forced a 45-minute rerun.

The runner signals a refusal with `# refused - <reason>` beside its existing TAP point. The project's
runner (`scripts/test-gate.mjs` in ai-workforce-platform) must print that line; until it does, a
refusal is still recorded red.

Milestone 239's story 04 later extended the same code: the refusal is also contradicted by a runner
report or progress file in the gate's scratch directory (`239/04 · a machine report contradicts an
otherwise valid pre-launch refusal`).

## Findings

- **F-01 (important, not blocking) — the refusal is honoured only for one project's runner name.**
  `ranNothing` (`packages/work/src/commands/regression-gate.mjs`) accepts the refusal only when the one
  failing TAP point is named exactly `"test-gate: " + reason`. `test-gate` is ai-workforce-platform's
  runner, so the `# refused -` protocol cannot be adopted by AOF's own sharded runner or any other
  project's. Fixing it means accepting any single failing point whose name ends with the reason, and
  updating the `refused` test double.
- **F-02 (minor) — the `# refused - <reason>` line is a runner protocol with no documentation.**
  The other program lines the gate reads (`# not finished -`, `# not started:`) are documented only in
  code too; `docs/acd.md`'s regression-gate entry names none of them.
