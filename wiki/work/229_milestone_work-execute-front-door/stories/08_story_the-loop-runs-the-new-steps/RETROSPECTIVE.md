---
doc: retrospective
promotionFrom: 1
---
# 229/08 · Retrospective

## R1 · A new loop step names every path the loop reaches an item through

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** architect · **Promoted to:** none

- **What happened:** The review took three rounds (Blockers 2, 1, 0), all on paths no scenario named: a
  security-only plan left the build session moving the story to in-review itself, a `refine_first` wave lane
  never read its plan, and a lane's `--resume` drove a parked approve run as its build.
- **Why:** The scenarios drove the sequential walk. The wave lane, resume and re-entry reach the same step by
  other code.
- **Lesson:** A contract that adds a step to the loop gives each entry path a scenario: the sequential walk, a
  wave lane, `aof work resume`, and re-entry after a failed run.
- **Refs:** 229 STATE `## Feedback (for retro)` (229/08 · review).

## R2 · Growing a loop vocabulary reaches every pin of it

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** Appending `benchmark-failed` and `approval-refused` to `LOOP_STOPS` reddened seven suites
  that pin the stop vocabulary or the loop's structure (FF-6306, FF-13105, FF-5304, FF-12404, FF-12602,
  `mesh-assignment-loop-directive`, `work-loop-stop-set`), none of them in `files:`.
- **Why:** The contract declared where the stops are raised, not where the vocabulary is counted.
- **Lesson:** When a contract adds to a closed loop vocabulary, search the tests for that vocabulary's name and
  declare each suite that pins it.
- **Refs:** 229 STATE `## Feedback (for retro)` (229/08 · process).
