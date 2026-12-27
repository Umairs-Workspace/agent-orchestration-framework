---
type: milestone
delivery: acceptance-criteria
number:
slug: run-work-on-a-cloud-vm
title: "Run a work item on a cloud VM"
status: not-started
owner: product-owner
created: 2026-12-27
updated: 2026-12-27
schema: 1
aofVersion: 0.1.0
depends: []
---
# Run a work item on a cloud VM

## Objective

`aof cloud run <ref>` hands one work item to a fresh VM. The VM refines, builds, reviews and verifies
it with nobody present, and pushes its work as it goes, so losing the VM never loses the work. The operator
can close the laptop while it runs.

## Scope

In scope:

- **Start.** `aof cloud run <ref>` leases a VM, sends the committed project, proves the machine can
  work, starts the item and returns.
- **Follow.** `aof cloud status` and `aof cloud logs` say what a run is doing, and whether it finished,
  needs the operator, or lost its machine.
- **Stop.** `aof cloud stop` ends a run and keeps the work done so far.
- **Save as it goes.** The VM commits and pushes every change to a private work repository, all the way through.
- **Collect.** `aof cloud collect` brings back the branch, the run records and the logs, and cleans up. It works
  after the VM has gone.
- **Publish.** The collected branch can be pushed and opened as a draft pull request, with the
  operator's own GitHub sign-in.
- **Several at once.** Each run has its own VM, up to the pool's cap.
- **Any project, any pool.** The commands that lease and destroy VMs are declared in the machine's own
  aof config. aof itself knows nothing about AWS or one company's pool.

Out of scope:

- Running only a test suite on a pool VM. That is a separate idea, items 1 to 4 of the pool's handover.
- Starting jobs from GitHub, Discord or a schedule.
- A VM that takes a second item, or is shared between projects.
- Continuing a half-finished conversation on another VM. The work is kept, the conversation is not.
- Showing cloud runs on the board and the fleet.
- Bedrock on a VM. Pool VMs have no AWS rights.

## Stories

To be broken down at refine. A proposed split is in STATE.md.

## Dependencies

- Spike 245, and stories 247 and 248: an unattended run works on a fresh Linux machine.
- The VM pool in voice-vox-infra: `docs/handover/aof-vm-pool.md` there.
