---
doc: retrospective
promotionFrom: 1
---
# 229/07 · Retrospective

## R1 · A rename searches for the old display name too

**Kind:** near-miss · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** architect · **Promoted to:** none

- **What happened:** After `loop:autonomous-cascade` became `loop:plan-cascade`, the watcher's title still read
  "Autonomous cascade" in its asset, its render, `wiki/work/controls.md`, the goldens, the manifest and the README
  and docs lists. The review found it.
- **Why:** The rename searched for the identifier, and a title-case display name does not match it.
- **Lesson:** When renaming, search for the old name in every spelling a person reads (title case, spaced words) as
  well as the identifier.
- **Refs:** 229 STATE `## Feedback (for retro)` (229/07 · review); 229/ADR-007 §2.
