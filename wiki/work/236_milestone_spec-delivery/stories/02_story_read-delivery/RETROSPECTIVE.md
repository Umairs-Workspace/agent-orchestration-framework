---
doc: retrospective
updated: 2026-12-15
promotionFrom: 1
---
# 236/02 · Read delivery and outstanding assumptions on the board and CLI — Retrospective

## R1 · Keep the return link readable at the smallest width

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The breadcrumb wrapped next to a long milestone title at 390px.
- **Why** — The title and return link competed for one narrow row.
- **Lesson** — Check a long title and the full keyboard return path in the production build at each supported width.
- **Refs:** runs/20261215T013157048Z-0000.json, tasks/01_detail.feature, 236 VERIFICATION.md F-01
