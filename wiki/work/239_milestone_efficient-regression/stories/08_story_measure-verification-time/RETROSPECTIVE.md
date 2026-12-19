---
doc: retrospective
updated: 2026-12-18
promotionFrom: 1
---
# 239/08 · Retrospective

Reconstructed on 18 December from [the recorded verification](../../VERIFICATION.md) and [story outcome](OUTCOME.md).

## R1 · Distinguish benchmark time from acceptance time

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** developer · **Raised by:** reassessment · **Promoted to:** none

- **What happened:** A short sample completed in seconds while the full decision took 30 minutes and 36 seconds.
- **Why:** The sample omitted work before the first test request and after the final runner result.
- **Lesson:** Use the end-to-end clock in 239/R1 for acceptance. Report the sample size and worker width separately when comparing throughput.
- **Refs:** 239 VERIFICATION.md, Measurement and Time to decision
