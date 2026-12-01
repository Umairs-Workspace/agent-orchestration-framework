---
doc: retrospective
promotionFrom: 1
---
# 213/05 · Retrospective

## R1 · Regenerate the wrapper before checking its output

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened:** The wrapper verification read a baseline during regeneration and carried obsolete expectations about its hint.
- **Why:** The asset and expected output were at different stages of generation.
- **Lesson:** Finish regeneration before running the wrapper and its rendered-output assertions.
- **Refs:** STORY.md, build and review; run 20261129T211826257Z-0000.json.
