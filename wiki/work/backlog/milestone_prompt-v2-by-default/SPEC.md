---
type: milestone
number:
slug: prompt-v2-by-default
title: "Version 2 is the default and the role agents retire"
status: not-started
owner: product-owner
created: 2026-12-08
updated: 2026-12-08
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/work-prompts-v2/README.md
depends: [226, 227]
---
# Version 2 is the default and the role agents retire

## Objective

A new project is rendered at version 2, version 2 no longer installs the eight role agents, and every
existing project reaches version 2 through `aof work update`. This milestone is scheduled only if
the spike `prompt-v2-earns-the-default` finds that version 2 earns it. A no-go keeps it in the
backlog until the operator re-scopes it.

## Scope

In scope:

- `aof init` writes `"version": "2"` for a new project.
- Version 2 text for the commands that still name a role agent: `shatter`, `assimilate-code`,
  `migrate`, `manual`, `add-milestone`, `add-story`, `insert-milestone`, `insert-story`.
- The version 2 overlay removes the role agents on every runtime. Keys that only steered a role
  (`work.agents.productOwner`, role-keyed `work.agents.models`) are deprecated with a doctor warning.
- Every repo in the fleet moves to version 2 through `aof work update`.
- Version 1 is frozen to fixes only.
- Possibly: slim the lifecycle commands (audit step 7), with a size budget in `aof work doctor`.

Out of scope:

- Deleting version 1. That is a later decision, made on the evidence threshold the spike sets.

## Stories

To be broken down.

## Dependencies

- `prompt-v2-earns-the-default`: its finding decides whether this milestone happens and what it
  must preserve.
- `codex-prompt-v2`: the role agents cannot be removed while Codex lifecycle text still names them.
