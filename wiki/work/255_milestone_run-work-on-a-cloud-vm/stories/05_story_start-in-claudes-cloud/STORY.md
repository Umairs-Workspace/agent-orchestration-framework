---
type: story
number: 05
slug: start-in-claudes-cloud
title: "Start an item in Claude's cloud"
parent: 255
status: not-started
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: []
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-008, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-009]
files: []
---
# 255/05 · Start an item in Claude's cloud

## User story

As an operator, I want `aof cloud claude run <ref>` to start an item in a Claude cloud session, so that I don't create branches and paste messages by hand for every item.

## Tasks

To be written at `aof:refine 255/05`.

## Notes

What it does, from the two sessions started by hand (software-factory 05 and voice-vox-core 019):

1. Check first: the item is committed, the Claude GitHub App covers this repository and every other one the project needs, and
   the environment is chosen. A missing repository is what stopped 019.
2. Create the branch and push it.
3. Start the session with `claude --cloud`, on that branch, with a standard first message: `/aof:start <ref>`, push after
   every commit, never to `main`, check the machine first, and what cannot be done there.
4. Record the session, so 255/06 can find it, and print its link.

This story also gives the VM commands their place in the name (ADR-008).

To find out at refine:

- Whether a slash command works as the first message from the terminal. It does on the website.
- Whether each repository can have its own default environment. `/remote-env` sets one default.
- Whether aof can see which repositories the GitHub App covers. The operator's `gh` lists the App but not its repositories.
