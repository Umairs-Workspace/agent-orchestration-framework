---
doc: retrospective
promotionFrom: 1
---
# 228/04 · Retrospective

## R1 · A deletion's citation fallout is scheduled at refine

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** The delete verdict removed tune and the acceptor. 17 `reads:` entries in
  delivered stories (127/01, 148/02, 153/05, 157/01, 157/02, 160/06, 160/10) still cite the deleted
  files, so the stream-wide `aof work validate` went red. The resolver accepts a rename, a forward or
  an archive move, but not a deletion, and a delivered record cannot be edited. No legal repair was
  left within the story, and the choice went to the operator at verify (VERIFICATION F-01).
- **Why:** Refine fixed the keep-or-delete test, and so knew that deletion was one outcome. It did not
  measure what deleting would break outside the code.
- **Lesson:** When a story may delete files, refine runs the stream-wide citation search for them
  and records the decision on any delivered citation in the contract, before the verdict.
- **Refs:** VERIFICATION F-01; backlog milestone `delete-the-rename-ledger`; TESTING.md "A file or
  control deleted".
