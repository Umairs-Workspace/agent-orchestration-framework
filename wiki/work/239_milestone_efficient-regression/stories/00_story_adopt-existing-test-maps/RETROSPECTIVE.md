---
doc: retrospective
updated: 2026-12-16
promotionFrom: 1
---
# 239/00 · Retrospective

## R1 · Count the startup declaration on a halt

**Kind:** near-miss · **Area:** contract · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The UAT halt assertion failed on unchanged baseline code after the resumable loop gained a startup record. Assert exactly the permitted state changes.
- **Why** — The fixture expected byte identity even though a new loop now publishes its declaration before its first action.
- **Lesson** — Check the exact startup record and metadata change on a halt. Keep the no-provider and inert JSON assertions.
- **Refs:** m237/D4, test/loop/autonomous-shell-out-prompt.test.mjs, 9b29c127, run 20261215T235340499Z-0000
