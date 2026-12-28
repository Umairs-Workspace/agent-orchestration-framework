---
type: story
number: 01
slug: get-the-machine-ready
title: "Get the machine ready"
parent: 255
status: done
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: [255/00]
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-005, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-007]
files: [packages/cloud/src/run.mjs, packages/cloud/src/prepare.mjs, packages/cloud/src/push-key.mjs, packages/cloud/src/ssh.mjs, packages/cloud/test/run.test.mjs, packages/cloud/test/push-key.test.mjs, packages/cloud/test/container/cloud-run.container.mjs, packages/cloud/test/container/world.mjs, .node-version]
---
# 255/01 · Get the machine ready

## User story

As an operator, I want a new machine proven before the work starts, so that a bad sign-in or a missing tool costs minutes and not a night.

## Tasks

- [x] `tasks/00_refuse-early.feature` — Refuse what cannot run before a VM is created
- [x] `tasks/01_prove-the-machine.feature` — Prove the machine before the item starts

## Notes

Written after the build, from commit `223e8783`. What covers each task:

- `00`: `packages/cloud/test/run.test.mjs`
- `01`: `run.test.mjs`, `supervisor-secrets.test.mjs`, and `container/cloud-run.container.mjs`, which needs Docker
