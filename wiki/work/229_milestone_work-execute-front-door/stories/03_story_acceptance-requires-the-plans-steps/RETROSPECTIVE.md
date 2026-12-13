---
doc: retrospective
promotionFrom: 1
---
# 229/03 · Retrospective

## R1 · A rule keyed by item type lists every type

**Kind:** misunderstanding · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** architect · **Promoted to:** none

- **What happened:** ADR-004 §3 named only the story and milestone scopes for required steps. The review found
  a chore's or spike's story steps checked nowhere (fixed by reading such a type as its own story), and two
  gaps remain for the operator: a standalone story's item step, and a story with no plan under a milestone
  whose plan requires a per-story step.
- **Why:** The example map was written from the milestone-and-stories shape, and the other types reached the
  rule only by falling through it.
- **Lesson:** When a contract keys a rule by item type, give the example map one row per type: milestone,
  story under a milestone, standalone story, chore, spike and uat.
- **Refs:** 229 STATE `## Feedback (for retro)` (229/03 · review close, and the amendment for the operator);
  229/ADR-004 §3.
