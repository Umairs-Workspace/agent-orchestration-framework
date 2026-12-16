---
doc: retrospective
promotionFrom: 1
---
# 233 · Retrospective

### R1 · Run newly identified controls before the longer suites

- **Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** product-owner · **Raised by:** FF-12706 · **Promoted to:** none
- **What happened:** A late change to the loop command brought FF-12706 into scope. It found two direct archive checks after 170 suites had already passed, requiring a new run on the corrected commit.
- **Why:** The additional controls ran at the end of a long queue. AOF binds results to the tested content, so a shared input edit invalidated the earlier results.
- **Lesson:** After a shared module changes, recompute the affected suites and run newly identified architecture controls before launching the slower regression groups.
- **Refs:** eac0d687, cc309dad, 127/FF-12706, [verification](VERIFICATION.md) and [the final gate](REGRESSION.md).
