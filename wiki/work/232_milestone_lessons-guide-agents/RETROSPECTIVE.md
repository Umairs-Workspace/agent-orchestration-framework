---
doc: retrospective
promotionFrom: 1
---
# 232 · Retrospective

### R1 · Keep a review checkout stable until the verdict returns

- **Kind:** near-miss · **Area:** process · **Stage:** build · **Owner:** product-owner · **Raised by:** AOF review · **Promoted to:** none
- **What happened:** Three independent reviews became invalid when another story changed the same checkout during review.
- **Why:** The reviewer checks the checkout for changes across the entire review. Different story write sets still shared one working tree.
- **Lesson:** Isolate the reviewed snapshot in a separate checkout before concurrent implementation continues.
- **Refs:** 232/00 run 20261216T182531285Z-0003, 232/01 run 20261216T182811393Z-0001 and 232/02 run 20261216T184951707Z-0003. The isolated reviews are in VERIFICATION.md.
