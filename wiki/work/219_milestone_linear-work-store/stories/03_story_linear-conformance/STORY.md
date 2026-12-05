---
type: story
number: 03
slug: linear-conformance
title: "The work verbs, the loop and migration are verified against Linear"
parent: 219
depends: [01, 02]
status: in-review
owner: product-owner
created: 2026-12-04
updated: 2026-12-04
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002, ADR-003, ADR-004, ADR-005]
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-002, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-003, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-004, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-005, wiki/work/219_milestone_linear-work-store/RESEARCH.md, wiki/work/205_milestone_work-verb-goldens/OUTCOME.md, test/golden/fixtures/work-stream/linear/board.yaml, test/golden/fixtures/work-stream/linear/adapter.mjs, test/golden/fixtures/work-stream/linear/README.md, test/golden/fixtures/work-stream/linear-adapter.test-support.mjs, test/golden/fixtures/work-stream/azure-devops/board.yaml, test/golden/fixtures/work-stream/file-adapter.mjs, test/golden/fixtures/work-stream/seed.json, test/golden/work-stream.lane.mjs, test/arch/work/acd-work-stream-golden-boundary.test.mjs, test/support/golden/harness.mjs, packages/work/src/commands/board-publish-stream.mjs, packages/work/src/commands/board-resync.mjs, packages/work/src/commands/board-access.mjs, packages/mesh/src/commands/desktop-preflight.mjs]
files: [test/golden/work-stream.test.mjs, test/golden/fixtures/work-stream/board-adapter.mjs, test/golden/fixtures/work-stream/linear-board.mjs, test/golden/fixtures/work-stream/linear-recordings.json, test/golden/fixtures/work-stream/run-case.mjs, test/golden/fixtures/work-stream/file-adapter.mjs, wiki/work/219_milestone_linear-work-store/VERIFICATION.md]
---
# 03 · The work verbs, the loop and migration are verified against Linear

## User story

As an operator choosing Linear for a real project, I want the same accepted work-verb captures,
a detected stale change, a resync and a migration shown to behave on a recorded Linear board and
once on a real workspace, so that I can trust board mode on Linear as I trust it on Azure.

## Tasks

- [x] [The accepted work-verb captures replay over a recorded Linear board](tasks/00_replay-over-linear.feature)
- [x] [The loop over a recorded Linear board stops on a competing edit and resumes after resync](tasks/01_conflict-and-resync.feature)
- [x] [publish-stream behaves the same over the recorded Linear and Azure boards](tasks/02_publish-stream-recorded.feature)
- [ ] [Live Linear runs, the daemon's access check and one real migration are recorded](tasks/03_live-linear.feature)

## Notes

Replay the 205 captures over a recorded Linear board that persists between CLI processes, as
209/05 does for Azure. Cover a competing edit that is refused before a write, and one that the
`foreign` latch catches after the write. Then cover conflict and resync, and `publish-stream`
over the recorded Linear and Azure boards, including a resume after an interrupted run and a
repeated run. Check how the gate schedules the extra lane before review (209 R3).

The live evidence is three operator-designated runs, recorded in the milestone's VERIFICATION:
publish, status change, stale change, conflict and resync on a real Linear workspace;
`board-access` passing in the daemon's environment on this node; and one real project migrated to
Linear, the project the operator names at that run (EXAMPLES Q1). Each records the measured window from the read to the write's acknowledgement (ADR-002).
No credential appears in the evidence.
