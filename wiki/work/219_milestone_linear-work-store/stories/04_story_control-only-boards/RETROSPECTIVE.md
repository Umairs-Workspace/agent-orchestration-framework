---
doc: retrospective
promotionFrom: 1
---
# 219/04 · A board only control nodes may reach keeps its work off mesh workers — Retrospective

## R1 · The near-miss recall ran after the build

**Kind:** mistake (recurring) · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Recurs:** 180/R2 · **Promoted to:** none

- **What happened:** as in 219/02, the near-miss recall ran after the build. Two of its four lines were honoured and two were irrelevant.
- **Why:** the recall was again taken as a review step, not a build input.
- **Lesson:** take the near-miss recall before the first edit.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/04 recall).

## R2 · A fixed 150 ms wait for a board poll went red under load at verify

**Kind:** near-miss · **Area:** code · **Stage:** verify · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened:** the "arms board poll" cases in `packages/mesh/test/projections.test.mjs` waited a fixed 150 ms and then asserted a poll had happened. The control-role case failed once under suite load at verify and passed 5/5 alone. The armed cases now wait for the poll with a 5 s deadline. Only the absence cases keep a fixed window.
- **Why:** the first poll loads the definition and the adapter, which takes longer than 150 ms on a loaded machine.
- **Lesson:** assert that something happened by waiting for it with a deadline. Keep a fixed window only for an absence check, which cannot go falsely red.
- **Refs:** 219 VERIFICATION `@finding-F-01`; m96/F-96-H.
