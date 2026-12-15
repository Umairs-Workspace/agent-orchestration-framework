---
doc: retrospective
updated: 2026-12-15
promotionFrom: 1
---
# 236/03 · Build directly and preserve obligations through escalation — Retrospective

## R1 · Check inventories against the combined branch

**Kind:** blocker · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The follow-up run stopped on FF-12702 after a guarded number conversion landed in the decision driver.
- **Why** — The original test baseline preceded the change to that driver.
- **Lesson** — Recheck source inventories after integration before interpreting new failures as regressions in the current story.
- **Refs:** runs/20261215T013152701Z-0000.json, runs/20261215T103729803Z-0001.json, FF-12702
