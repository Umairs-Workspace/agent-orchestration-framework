---
doc: retrospective
updated: 2026-12-18
promotionFrom: 1
---
# 239/02 · Retrospective

Reconstructed on 18 December from [the recorded verification](../../VERIFICATION.md) and [story outcome](OUTCOME.md).

## R1 · Count conservative fallbacks separately

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** developer · **Raised by:** reassessment · **Promoted to:** none

- **What happened:** The replay included all 17 sampled failures but widened seven of its nine comparisons.
- **Why:** Selecting every suite includes each known failure without testing whether the narrower rule would cover it.
- **Lesson:** Report the number of bounded comparisons alongside misses and excess selections. Exclude missing reports from claims of savings.
- **Refs:** 239 VERIFICATION.md, 239/02 E1–E2
