---
type: story
number: 04
slug: bring-the-work-home
title: "Bring the work home"
parent: 255
status: done
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: [255/02, 255/03]
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-003, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-004]
files: [packages/cloud/src/collect.mjs, packages/cloud/test/collect.test.mjs, packages/cloud/test/support/bin/gh, packages/cloud/test/support/bin/ssh, test/arch/cloud/acd-cloud-destroys-after-push.test.mjs]
---
# 255/04 · Bring the work home

## User story

As an operator, I want one command to bring a run's work back as a branch I can review and clean up after it, so that nothing is lost and nothing is left running.

## Tasks

- [x] `tasks/00_collect-a-run.feature` — Collect a run as one branch
- [x] `tasks/01_clean-up-last.feature` — Clean up only when the work is here
- [x] `tasks/02_open-a-draft.feature` — Open a draft pull request when asked

## Notes

Written after the build, from commit `223e8783`. What covers each task:

- `00`, `01`, `02`: `packages/cloud/test/collect.test.mjs`. `gh` and `ssh` there are stand-ins
- `01`: also `container/cloud-run.container.mjs`, with control FF-03
