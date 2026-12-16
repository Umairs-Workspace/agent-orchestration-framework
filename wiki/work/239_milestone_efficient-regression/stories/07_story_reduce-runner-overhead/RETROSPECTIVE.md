---
doc: retrospective
updated: 2026-12-16
promotionFrom: 1
---
# 239/07 · Retrospective

## R1 · Isolate the fixture lane list

**Kind:** near-miss · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — A harness test requesting two temporary modules ran production goldens too. Test the exact selected inventory before replay.
- **Why** — The writer added supplied lanes to its default production list.
- **Lesson** — Request fixture-only mode for the harness self-test and assert the exact output directories. Exercise the independent production matrix separately.
- **Refs:** scripts/golden.mjs, test/golden/golden-harness.test.mjs, run 20261216T000515744Z-0000
