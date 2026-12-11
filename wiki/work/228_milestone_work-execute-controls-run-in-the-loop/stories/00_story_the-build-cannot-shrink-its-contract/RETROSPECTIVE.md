---
doc: retrospective
promotionFrom: 1
---
# 228/00 · Retrospective

## R1 · Run a new write's slow end-to-end suites before re-review

**Kind:** near-miss · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

- **What happened:** Fix round 1 had the loop make the move to `in-review` itself when code review is
  off. Its helper caught only `ratchet-*` errors, so a board conflict escaped as a crash instead of
  the loop's `board-conflict` halt. The round-2 behavioural judge read "other errors propagate as
  before" as safe. Only `test/golden/work-stream.test.mjs` caught it (209/05 task02 E4/E5 and two
  219/03 task01 cases), before 00 moved.
- **Why:** The delta review judged the diff and not the new write's failure paths, and the fix
  round's run left out the slow golden lane.
- **Lesson:** When a fix makes a component perform a write it never performed before, run that
  write's slow end-to-end suites before re-review, not after.
- **Refs:** 228 STATE `## Feedback (for retro)`; 228/R1 (the ADR rules this story's review had to
  settle).
