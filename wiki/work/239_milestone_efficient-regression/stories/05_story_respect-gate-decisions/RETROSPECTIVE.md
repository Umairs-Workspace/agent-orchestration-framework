---
doc: retrospective
updated: 2026-12-18
promotionFrom: 1
---
# 239/05 · Retrospective

Reconstructed on 18 December from [the recorded verification](../../VERIFICATION.md) and [story outcome](OUTCOME.md).

## R1 · Keep a malformed hold from authorising a launch

**Kind:** mistake · **Area:** process · **Stage:** verify · **Owner:** developer · **Raised by:** reassessment · **Promoted to:** none

- **What happened:** Finding F-02 showed that a malformed saved hold could allow another trial.
- **Why:** The decision reader did not distinguish an invalid record from permission.
- **Lesson:** Require a valid recorded operator decision. Retain the negative case across a new commit and a runtime switch.
- **Refs:** 239 VERIFICATION.md, F-02 and 239/05 E1–E2
