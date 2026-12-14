---
doc: retrospective
updated: 2026-12-14
promotionFrom: 1
---
# 230/03 · An operator can choose a decision reviewer and resume with the same settings — Retrospective

## R1 · A revision boundary read a stale snapshot

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The F-42 repair took the reviewer selection on an ordinary loop run as proof of
  an earlier revision. That selection records the revision at loop start, so a clean review was
  ignored and 230/06's driven E1 E3 E4 case went red.
- **Why** — Only coordinator records state the revision they acted on. A loop declaration carries a
  snapshot from before the decision was written.
- **Lesson** — Take revision evidence only from records the coordinator writes, and run the driven
  loop cases when changing decision subject logic.
- **Refs:** `@finding-F-42`; review `20261214T185703113Z-0005`; repair `25525e53`, clean on
  `20261214T211328038Z-0008`.
