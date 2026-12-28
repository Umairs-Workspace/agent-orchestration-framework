---
type: story
number: 02
slug: run-the-item-alone
title: "Run the item with nobody there"
parent: 255
status: done
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: [255/01]
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-006, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-007]
files: [packages/cloud/src/observe.mjs, packages/cloud/src/records.mjs, packages/cloud/src/vm/launch.mjs, packages/cloud/src/vm/supervisor.mjs, packages/cloud/src/vm/hand-over.mjs, packages/cloud/test/supervisor.test.mjs, packages/cloud/test/supervisor-keeps.test.mjs, packages/cloud/test/supervisor-secrets.test.mjs, packages/cloud/scripts/test-linux.sh, test/arch/cloud/acd-cloud-secrets-stay-in-memory.test.mjs]
---
# 255/02 · Run the item with nobody there

## User story

As an operator, I want to close my laptop and see later how the run is going or how it ended, so that long work does not depend on me or my machine.

## Tasks

- [x] `tasks/00_end-with-the-truth.feature` — Report the result from the item, not the exit code
- [x] `tasks/01_follow-and-stop.feature` — Follow a run and stop it
- [x] `tasks/02_keep-secrets-in-memory.feature` — Keep both secrets in memory

## Notes

Written after the build, from commit `223e8783`. What covers each task:

- `00`: `packages/cloud/test/supervisor.test.mjs`, `supervisor-keeps.test.mjs` and `exec.test.mjs`
- `01`: `supervisor.test.mjs`, `collect.test.mjs` for status, and `container/cloud-run.container.mjs`
- `02`: `supervisor-secrets.test.mjs` and `supervisor-keeps.test.mjs`, with control FF-04
