---
type: story
number: 08
slug: the-first-real-vm-run
title: "The first run on a real pool VM"
parent: 255
status: not-started
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: [255/04]
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-003, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-004, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-005]
files: []
---
# 255/08 · The first run on a real pool VM

## User story

As an operator, I want one real item built on a pool VM, so that I know the VM route works outside containers.

## Tasks

To be written at `aof:refine 255/08`.

## Notes

Everything so far ran in containers, with a stand-in for Claude, a bare repository over SSH and a Docker pool. This story uses the real
three, for one hour first and then for longer. What the operator does before it is in STATE.md.

It needs a new item. software-factory's 05, chosen on 2026-12-27, was built in Claude's cloud instead.
