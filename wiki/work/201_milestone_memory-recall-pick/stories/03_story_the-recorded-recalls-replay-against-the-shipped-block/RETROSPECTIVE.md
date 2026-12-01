---
doc: retrospective
promotionFrom: 1
---
# 201/03 · The recorded recalls replay against the shipped block — Retrospective

## R1 · A control that lists importers or callers says which trees it does not sweep

**Kind:** near-miss · **Area:** architecture · **Stage:** build · **Owner:** architect · **Raised by:** architect · **Promoted to:** none

- **What happened:** `scripts/memory-recall-replay.mjs` imports the recall-pick leaf
  (`buildPickRequest`, `pickAnnouncement`) and calls `askModel`. FF-20101's importer list and
  FF-20103's caller list sweep runtime source and not `scripts/`, so neither names it, and both
  read as complete lists.
- **Why:** The controls were written in 201/00 and 201/01, before a script was a caller, and their
  sweep roots were chosen for runtime code.
- **Lesson:** A control whose message names "the only importers" or "the only callers" states its
  sweep roots in that message, or sweeps `scripts/` too. A reuse it cannot see is recorded beside
  it, as this story's review did.
- **Refs:** STATE `## Feedback (for retro)` (routed at 201/03's review close); FF-20101, FF-20103.
