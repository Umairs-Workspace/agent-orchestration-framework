---
doc: retrospective
updated: 2026-12-14
promotionFrom: 1
---
# 230/07 · Delegation within one story — Retrospective

## R1 · A failed start still left a run record

**Kind:** blocker · **Area:** process · **Stage:** refine · **Owner:** product-owner · **Raised by:** verifier · **Promoted to:** none

- **What happened** — A read-only database interrupted run-start before status propagation on 230/07. The failed run remained on disk.
- **Why** — The work index refused a write after the run file was created.
- **Lesson** — After a partial run start, check the run record and item status before retrying with a writable work index.
- **Refs:** 230/07 run `20261213T200710633Z-0000`.
