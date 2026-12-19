---
doc: retrospective
updated: 2026-12-18
promotionFrom: 1
---
# 239/06 · Retrospective

Reconstructed on 18 December from [the recorded verification](../../VERIFICATION.md) and [story outcome](OUTCOME.md).

## R1 · Resume only from a matching checkpoint

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** developer · **Raised by:** reassessment · **Promoted to:** none

- **What happened:** The interruption trial recovered completed positions and rejected stale or corrupt records. F-03 also flagged duplicate interpretation of interruption in retry advice.
- **Why:** An interrupted report alone cannot establish which positions finished.
- **Lesson:** Use the shared interruption verdict and match the checkpoint to the inventory. Limit recovery to file granularity for older runners.
- **Refs:** 239 VERIFICATION.md, F-03 and 239/06 E1–E2
