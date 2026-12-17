---
doc: retrospective
promotionFrom: 1
---
# 235/00 · Retrospective

### R1 · Check every promotion before suppressing a lesson

- **Kind:** near-miss · **Area:** security · **Stage:** build · **Owner:** developer · **Raised by:** independent review · **Promoted to:** none
- **What happened:** Current guidance hid a lesson after its promoted check lost verification history.
- **Why:** The first implementation checked only histories still present on disk. The missing history disappeared from the set of obligations.
- **Lesson:** Check every promotion independently and test loss of one target while the other still works.
- **Refs:** Review 20261217T080541518Z-0001 and 235/00 E3.
