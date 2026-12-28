---
type: story
number: 00
slug: lease-a-vm-and-give-it-back
title: "Lease a VM and give it back"
parent: 255
status: done
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: []
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-002, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-003]
files: [packages/cloud/src/pool.mjs, packages/cloud/src/settings.mjs, packages/cloud/src/check.mjs, packages/cloud/src/exec.mjs, packages/cloud/src/commands.mjs, packages/cloud/src/find-token.mjs, packages/cloud/README.md, packages/cloud/package.json, packages/cloud/test/pool.test.mjs, packages/cloud/test/settings.test.mjs, packages/cloud/test/check.test.mjs, packages/cloud/test/exec.test.mjs, packages/cloud/test/container/docker-pool.mjs, test/arch/cloud/acd-cloud-pool-is-declared.test.mjs, test/arch/cloud/acd-cloud-config-is-machine-only.test.mjs, test/arch/cloud/support.mjs, test/arch/cloud/index.mjs]
---
# 255/00 · Lease a VM and give it back

## User story

As an operator, I want aof to lease a VM from the pool my machine declares and always give it back, so that I can use any pool and never pay for, or destroy, a VM by mistake.

## Tasks

- [x] `tasks/00_declare-the-pool.feature` — Declare the pool in the machine's own config
- [x] `tasks/01_lease-and-release.feature` — Lease one VM for one run, and release only that one

## Notes

Written after the build, from commit `223e8783`. What covers each task:

- `00`: `packages/cloud/test/settings.test.mjs` and `check.test.mjs`, with controls FF-01 and FF-02
- `01`: `packages/cloud/test/pool.test.mjs`
