---
doc: retrospective
updated: 2026-12-15
promotionFrom: 1
---
# 236/04 · Accept each promised result only with current evidence — Retrospective

## R1 · Exercise archive readers when changing exact lookup

**Kind:** blocker · **Area:** contract · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The archive test still expected the old lookup shape after two fields were added.
- **Why** — The exact response changes for archived items too.
- **Lesson** — Run legacy archive and live lookup examples together and assert the extra fields on the same moved record.
- **Refs:** runs/20261215T124615786Z-0001.json, runs/20261215T183458842Z-0002.json, test/work/stream/work-archive-is-a-move.test.mjs
