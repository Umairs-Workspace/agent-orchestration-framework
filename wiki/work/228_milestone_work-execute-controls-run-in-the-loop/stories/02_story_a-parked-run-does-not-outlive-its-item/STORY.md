---
type: story
number: 02
slug: a-parked-run-does-not-outlive-its-item
title: "A parked run does not outlive its accepted item"
parent: 228
status: in-review
owner: product-owner
created: 2026-12-09
updated: 2026-12-10
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-003-treat-a-parked-run-on-an-accepted-item-as-an-orphan-that-reclaim-must-reach, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/RESEARCH.md, packages/execution/src/run-transitions.mjs, packages/contracts/src/freshness.mjs, packages/work/src/effects.mjs, packages/work/src/lifecycle.mjs, packages/acd/assets/loops/run-resilience.md, packages/core/src/application/bindings/run-store.mjs, packages/core/src/application/bindings/commands/run-start.mjs, wiki/work/222_milestone_independent-code-review-phase/runs/node-7297/20261207T135637180Z-0005.json, test/arch/work/acd-status-rollback-bounded.test.mjs]
files: [packages/execution/src/runs.mjs, packages/work/src/commands/run-start.mjs, packages/work/src/doctor/index.mjs, test/work/doctor-run-open-on-done-item.test.mjs, test/work/index.mjs, packages/execution/test/runs.test.mjs, packages/execution/test/run-store-state-machine.suite.mjs, packages/work/test/run-commands.test.mjs, test/run/run-heartbeat-reclaim.test.mjs, test/run/run-lifecycle-restart.test.mjs, wiki/work/222_milestone_independent-code-review-phase/runs/node-7297/20261207T135637180Z-0005.json, test/arch/testing/acd-source-directory-budget.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs, packages/execution/src/run-transitions.mjs, packages/core/src/application/bindings/commands/run-start.mjs, packages/work/src/doctor/run-open.mjs, test/arch/run/acd-run-reclaim-stale-only.test.mjs, test/arch/audit/acd-controls-never-execute.test.mjs, test/bundle/yarn-installation.test.mjs]
---
# 02 · A parked run does not outlive its accepted item

## User story

As an operator reading run status after a merge,
I want a run left waiting on a question for an item that has since been accepted to be closed by the ordinary reclaim,
so that `aof work run-status` shows only work that is really in flight, and a stale run on a finished item never misleads me or the loop.

## Tasks

- [x] [00 · Judge a parked run on an accepted item](tasks/00_judge-a-parked-run-on-an-accepted-item.feature)
- [x] [01 · Sweep accepted items on run-start](tasks/01_sweep-accepted-items-on-run-start.feature)
- [x] [02 · Doctor names a run left on an accepted item](tasks/02_doctor-names-a-run-left-on-an-accepted-item.feature)

## Notes

- The cause was measured at refine (RESEARCH R4). The 222 verify run is parked on an unanswered
  ask. Three rules combine to keep it open: `staleRunningRuns` exempts every parked run; reclaim
  scans only items being minted on; and a foreign node with no presence record here is "hands off".
- The fix lives in reclaim, as the SPEC places it (ADR-003). The exemption ends at `done`, and the
  run-start sweep reaches `done` items. Staleness still applies, so a verify session that has just
  accepted its item is never reclaimed.
- The run record for 222 is in `files:` because the story's verification is that the next
  `run-start` reclaims it. The reclaim edge writes the record, and nobody edits it by hand.
- The doctor warning for a `done` item holding a `running` run is in ADR-003's Consequences.

## Ratchet base supplied

- 2026-12-10 · base aa7aa3bf527806d4653c0559d813bbd6237f93d9 (supplied as aa7aa3bf527806d4653c0559d813bbd6237f93d9) · Run 20261210T121659835Z-0000 was minted before 228/00's snapshot reactor existed, so no snapshot is pinned. aa7aa3bf is the HEAD the build started from. The task features were uncommitted refine output, last modified at or before 11:55, before the 12:16 mint, and unchanged by the build.
