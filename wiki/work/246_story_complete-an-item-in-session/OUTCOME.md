# 246 · One command completes a work item in the session you are in — Outcome

## Delivered

### In-session completion
`/aof:start <ref>` (`$aof-start` in Codex) takes one work item to accepted in the session it runs in, handing the build and reviews to subagents and launching no loop.

### A printed goal
`/aof:generate-goal <ref>` (`$aof-generate-goal`) prints one `/goal` line that sets a session goal and runs `/aof:start`, and says so instead when the item is already done.

### Spec acceptance on hand-recorded runs
A spec milestone's build, approval and verify runs count towards acceptance whether a loop or an operator recorded them, each tied to the revision its plan was assessed at.

## Assumptions

- **One item at a time** — a range of items stays with `aof work start`.
- **A goal needs the operator** — Claude Code offered no goal tool in any session tried, so the operator pastes the line.

## Gaps

### The goal line when `/aof:start` runs without a goal
- **Status:** open
- **Discharge condition:** an interactive `/aof:start` with no goal is seen to print the `/goal` line before it starts work.
Scripted sessions left the line out.

### Codex, OpenCode and acceptance-criteria milestones
- **Status:** open
- **Discharge condition:** `/aof:start` takes an item to accepted on Codex and on OpenCode, and takes one acceptance-criteria milestone to accepted.
Those paths are checked as rendered text only.
