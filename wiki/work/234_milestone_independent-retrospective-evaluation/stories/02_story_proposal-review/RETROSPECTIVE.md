---
doc: retrospective
promotionFrom: 1
---
# 234/02 · Retrospective

### R1 · Keep the selected opinion with a repeated proposal

- **Kind:** near-miss · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** independent review · **Promoted to:** none
- **What happened:** Two opinions recommended identical edits but differed in dissent. Selecting the second after proposing the first returned the first opinion’s attribution as a successful result.
- **Why:** The retry check compared the proposal and evidence without comparing the selected opinion.
- **Lesson:** Check attribution as well as proposed content before treating an explicit selection as an identical retry. Test the same edits with different opinions and preserve the pending decision on conflict.
- **Refs:** 234/02 E2, review 20261217T002514204Z-0002, fix 20261217T002837824Z-0003 and recheck 20261217T002954987Z-0004.
