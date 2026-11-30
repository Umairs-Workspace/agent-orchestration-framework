---
doc: retrospective
promotionFrom: 1
---
# 213/03 · Retrospective

## R1 · Check rendered discovery fragments in context

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened:** The autonomous paragraph initially landed inside the preceding contract list item.
- **Why:** Checking only the source fragment missed its position in the installed instructions.
- **Lesson:** Exercise the installed fragment and its surrounding list as part of the wording change.
- **Refs:** STORY.md, build and review; run 20261129T193310284Z-0000.json.
