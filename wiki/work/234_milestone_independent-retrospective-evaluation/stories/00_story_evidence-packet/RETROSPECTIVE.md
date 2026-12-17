---
doc: retrospective
promotionFrom: 1
---
# 234/00 · Retrospective

### R1 · Exercise every representation of excluded evidence

- **Kind:** near-miss · **Area:** security · **Stage:** build · **Owner:** developer · **Raised by:** independent review · **Promoted to:** none
- **What happened:** A story preview excluded sibling feedback but still exposed the sibling's controls through both the parent's register and its architecture text.
- **Why:** The first test put sibling data into feedback and decisions alone. The parent register also appeared in the text sent to the model.
- **Lesson:** Test the same excluded evidence in every representation. Filter the register and the source document before assembling a story preview.
- **Refs:** Review 20261216T234819805Z-0001, follow-up 20261216T235211351Z-0003 and 234/00 E1.
