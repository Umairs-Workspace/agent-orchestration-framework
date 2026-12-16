---
doc: retrospective
promotionFrom: 1
---
# 233/02 · Retrospective

### R1 · Carry the Markdown block position into the edit

- **Kind:** near-miss · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** independent security review · **Promoted to:** control:233/FF-23303
- **What happened:** A fenced example duplicated an ADR. The brief reader found the right block but replaced the first literal copy, leaving the superseded clause in a story brief.
- **Why:** The reader discarded the structural location and searched the document again by value.
- **Lesson:** Keep the structural position from the Markdown parser through the edit. Test an example with the same bytes before the authoritative heading.
- **Refs:** 233/02 review 20261216T204846016Z-0001 and follow-up 20261216T205540895Z-0003. See 233/ADR-003 and VERIFICATION.md.
