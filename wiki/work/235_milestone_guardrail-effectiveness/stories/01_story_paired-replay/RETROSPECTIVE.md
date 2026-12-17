---
doc: retrospective
promotionFrom: 1
---
# 235/01 · Retrospective

### R1 · Recompute protection from observed trials

- **Kind:** near-miss · **Area:** security · **Stage:** build · **Owner:** developer · **Raised by:** independent review · **Promoted to:** none
- **What happened:** A replay with no paired observations could hide a lesson when the summary and digest looked valid.
- **Why:** The reader checked the identity of the stored result but accepted the writer's summary without checking the number or contents of the trials.
- **Lesson:** Recompute a replay verdict from the full set of supported observations before using it in recall.
- **Refs:** Review 20261217T081629315Z-0001 and 235/01 E4.
