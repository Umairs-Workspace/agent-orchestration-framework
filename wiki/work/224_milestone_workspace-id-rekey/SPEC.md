---
type: milestone
number: 224
slug: workspace-id-rekey
title: "A duplicate workspace id can be moved onto the canonical one across every store, and nothing is lost or left behind"
status: in-progress
owner: product-owner
created: 2026-10-30
updated: 2026-12-08
schema: 1
aofVersion: 0.1.0
---
# 224 · A duplicate workspace id can be moved onto the canonical one across every store, and nothing is lost or left behind

## Objective

TECH_DEBT item 4's last residue (its part E), split out at 175's verify on 2026-10-30, after parts
A–D were fixed there.

One repository can sit under two workspace ids in the fleet's stores. One is the path-derived id
from before m42 pinned identity at clone time. The other is the canonical id the clone now pins.
Nothing can move rows from one to the other. `scripts/prune-projection.mjs` only deletes. It also
covers 8 of the roughly 14 workspace-keyed tables, and skips:
- `global_assignments` and `work_item_observations`;
- `global_item_branches` and `global_assignment_directives`;
- `global_recovery_pushes` and `global_resync_requests`;
- the effects journal and the loop asks.

So an operator who finds a duplicate can delete one half of the history, or live with both.

The milestone is met when an operator can preview the move of everything a duplicate id holds
onto its canonical id, then apply it, on the Windows control node and on a worker. After the
move, no store, file or marker names the old id, and the fleet, the board and dispatch read one
workspace with its whole history.

## Scope

In scope:
- **A rekey verb, dry-run by default.**
  - It lists every row, file and marker it would move.
  - It applies only on an explicit flag, in one transaction per store.
- **Every place keyed by workspace id:**
  - every `projection.sqlite` table with a `workspace_id` column;
  - the descriptor files under `~/.aof/mesh/workspaces/`;
  - the effects journal event payloads that carry `workspaceId`;
  - the loop asks filtered by it;
  - a checkout's pinned `mesh.workspaceId`;
  - `mesh.repo.workspaceId` markers.
- **Collisions.** A defined rule for primary-key collisions, e.g. one `(workspace_id, ref)` held
  under both ids. Which row wins is stated, and the loser is reported, never silently dropped.
- **Dispatch history.** A stated decision on what happens to assignments, branches, directives
  and observations recorded under the old id.
- **A census.** A fitness function that fails when a new table or file keyed by workspace id is
  not covered by the rekey.

Out of scope:
- **Detecting duplicates automatically or rekeying on its own.** The operator names the old and
  new ids; this milestone does not decide that two ids are one repo.
- **Parts A–D of item 4.** Fixed at 175's verify (2026-10-30).
- **Re-deriving identity.** `resolveWorkspaceId` stays the one home, unchanged.

## Stories

- [x] [00 · Every place keyed by workspace id is registered, and the prune reaches all of them](stories/00_story_workspace-keyed-register/STORY.md)
- [x] [01 · The projection store and the journal move a duplicate id's rows onto the canonical id](stories/01_story_rekey-sqlite-stores/STORY.md)
- [x] [02 · The runtime files, the pins and the checkouts move a duplicate id onto the canonical one](stories/02_story_rekey-files-and-identity/STORY.md)
- [ ] [03 · The operator previews and applies a rekey with one verb, on each node](stories/03_story_rekey-verb/STORY.md)

00 comes first. 01 and 02 are independent and share only the package's export map. 03 composes all three.

## Dependencies

- **m42 (archived), item 4's one identity home and the clone-time pin.** They define which id is
  canonical.
- **The Windows control node and a worker node.** This standalone MacBook holds no duplicate ids,
  so the real verification runs where they exist.
