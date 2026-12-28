---
type: story
number: 03
slug: save-as-it-goes
title: "Save the work as it goes"
parent: 255
status: in-progress
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: [255/01]
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-004]
files: [packages/cloud/src/vm/save.mjs, packages/cloud/src/work-repository.mjs, packages/cloud/test/save.test.mjs, test/arch/cloud/acd-cloud-saves-leave-the-loop-alone.test.mjs]
---
# 255/03 · Save the work as it goes

## User story

As an operator, I want a VM to push every change by itself, so that losing the VM costs me about two minutes of work.

## Tasks

- [x] `tasks/00_save-every-worktree.feature` — Save every worktree without disturbing the loop
- [x] `tasks/01_push-safely.feature` — Push safely, and keep trying

## Notes

Written after the build, from commit `223e8783`. What covers each task:

- `00`: `packages/cloud/test/save.test.mjs` and `container/cloud-run.container.mjs`, with control FF-05
- `01`: `save.test.mjs` and `supervisor-secrets.test.mjs`
