---
doc: retrospective
promotionFrom: 1
---
# 213/06 · Retrospective

## R1 · Check the real process timeout

**Kind:** near-miss · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened:** A CLI fixture exited before printing its final report under load.
- **Why:** The original test checked the exit status but omitted the process timeout error.
- **Lesson:** Assert the spawn result and the final observable report independently.
- **Refs:** STORY.md, build and review; run 20261129T220832949Z-0000.json.
