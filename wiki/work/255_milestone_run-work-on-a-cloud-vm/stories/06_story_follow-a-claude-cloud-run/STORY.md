---
type: story
number: 06
slug: follow-a-claude-cloud-run
title: "Follow a Claude cloud run and bring it home"
parent: 255
status: not-started
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: [255/05]
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-009]
files: []
---
# 255/06 · Follow a Claude cloud run and bring it home

## User story

As an operator, I want to see whether a Claude cloud run is moving, stuck or finished, and send it a message, so that I don't watch a browser tab.

## Tasks

To be written at `aof:refine 255/06`.

## Notes

- **Progress comes from the branch.** The session pushes after every commit, so its branch holds the item's status, open questions and
  run records. `needs-you` and `done` mean what they mean for a VM (ADR-006).
- **A message** goes with `claude -p "<message>" --cloud <session>`. It is queued, and the reply is not waited for.
- **Anthropic documents no command** to list cloud sessions, read their status or stop one. A session that stops before it commits
  is therefore silent: 019 waited for repository access with nothing on its branch. Decide at refine how aof notices that.
- `collect` has no VM or key to remove. It names risky files and opens the draft pull request, as 255/04 does.
