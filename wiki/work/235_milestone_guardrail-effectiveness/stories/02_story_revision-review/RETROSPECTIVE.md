---
doc: retrospective
promotionFrom: 1
---
# 235/02 · Retrospective

### R1 · A restored revision has a new approval

- **Kind:** near-miss · **Area:** security · **Stage:** build · **Owner:** developer · **Raised by:** independent review · **Promoted to:** none
- **What happened:** A restored rule accepted an old withdrawal and lost proof of its original approval when earlier events were removed.
- **Why:** The original withdrawal command identified only the content. The history reader checked local transitions without reconstructing which earlier approval permitted a rollback.
- **Lesson:** Verify the prior approval on read and distinguish approval history from revision identity when accepting a withdrawal.
- **Refs:** Review 20261217T082704063Z-0001 and 235/02 E3.
