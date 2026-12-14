---
doc: retrospective
updated: 2026-12-14
promotionFrom: 1
---
# 230/05 · The operator can keep or return each decision and recover after a stop — Retrospective

## R1 · Operator tests inherited a loop identity

**Kind:** blocker · **Area:** process · **Stage:** verify · **Owner:** developer · **Raised by:** security reviewer · **Promoted to:** none

- **What happened** — The security reviewer ran `review-stays-cold.test.mjs` from its own loop
  session. The operator cases inherited `AOF_RUN_ID`, the operator guard refused their answers, and
  F-29's delivery and skip steps never ran.
- **Why** — The fixture read the process environment, so it acted as the operator only when no loop
  identity was present.
- **Lesson** — Tests of operator-only paths must set the operator environment explicitly.
- **Refs:** `@finding-F-45`; review `20261214T211328249Z-0012`; repair `2c8869cf`, clean on
  `20261214T222127728Z-0014`.
