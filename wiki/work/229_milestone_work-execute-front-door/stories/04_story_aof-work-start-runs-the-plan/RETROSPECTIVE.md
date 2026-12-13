---
doc: retrospective
promotionFrom: 1
---
# 229/04 · Retrospective

## R1 · A real child's spawn needs a case that crosses the seam's own bound

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** product-owner · **Promoted to:** none

- **What happened:** The range runner spawned each member's whole loop through the family's bounded seam with no
  deadline, so `runBounded`'s 60-second default killed every real member mid-build, and the lane was then merged
  home anyway. The suites drove the lane path through a stand-in `spawnLoop`, and the build left "a live range
  start" as a verify-time note. The first live start at verify found it.
- **Why:** The stand-in returned at once, so no case ever ran a child for longer than the seam's default, and the
  default was invisible at the call site.
- **Lesson:** When a story spawns a real child through a bounded seam, give it a case that asserts the bound it
  hands the seam, or runs a child past the seam's default. Never leave the production path to a note.
- **Refs:** 229 VERIFICATION `@finding-F-01`; m129/F-16 (the same default at a lane drive); 229/ADR-005 §4's
  amendment.
