---
doc: retrospective
promotionFrom: 1
---
# 228/03 · Retrospective

## R1 · Mint the story's run and take its recall before the first edit

**Kind:** mistake (recurring) · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Recurs:** 203/02/R4 · **Promoted to:** none

- **What happened:** The story's run (`20261211T113752302Z-0000`) and its near-miss recall were taken
  after the code was written. Only the milestone run had been minted first. The run's `sessionId` is
  unattributed. The recall surfaced m126/00 R6 ("built by a run that recorded nothing"), which the
  late mint could honour only after the fact.
- **Why:** The build started from the milestone run and treated the story mint as bookkeeping.
- **Lesson:** The story's own `run-start` and recall come before the first edit. A recall taken after
  the code is written can no longer change the build.
- **Refs:** 228 STATE (228/03 build, "Process slip").
