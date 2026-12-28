---
type: story
number: 09
slug: vm-credentials-that-expire
title: "VM credentials that expire by themselves"
parent: 255
status: not-started
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: []
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-004, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-007]
files: []
---
# 255/09 · VM credentials that expire by themselves

## User story

As an operator, I want a VM to hold only credentials that run out soon, so that a leaked one is worth little.

## Tasks

To be written at `aof:refine 255/09`.

## Notes

- **The push key.** The operator prefers a GitHub App to deploy keys (2026-12-28). An App token lasts one hour, so a VM working alone
  needs something to renew it without holding the App's private key. aof already mints such tokens for mesh clones
  (`packages/mesh/src/clone-credential-provider.mjs`).
- **The Claude token.** `claude setup-token` makes one that lasts a year, and Anthropic documents no way to cancel it. ADR-007
  relied on cancelling it.
- **The pool's Tailscale key** is reusable and is in every VM's startup data, where the agent can read it. Changing that is the pool
  owner's, in voice-vox-infra.
