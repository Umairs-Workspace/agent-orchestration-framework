---
doc: retrospective
promotionFrom: 1
---
# 229/05 · Retrospective

## R1 · A moved argv has callers outside the packages that own it

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** architect · **Promoted to:** none

- **What happened:** Moving `--stop`, `--resume` and the hand-off switches onto `aof work stop` and `aof work resume`,
  the SPEC's caller list missed the Discord `/loop` actions and the desktop supervisor's runtime gate. The gate
  admitted only `work loop` rows and would have stopped a supervised loop with an unknown flag; review found it as
  the round's Blocker.
- **Why:** The caller list was drawn from the work-loop and core packages. The supervisor is Rust under
  `apps/desktop`, and the Discord dispatch builds the argv in `packages/messaging`.
- **Lesson:** Before contracting a moved or removed argv, search the whole repository, `apps/` and the Rust
  sources included, for the old spelling, and list every caller in the contract.
- **Refs:** 229 STATE `## Feedback (for retro)` (229/05 · review round 1, and · production text); 229/ADR-006.
