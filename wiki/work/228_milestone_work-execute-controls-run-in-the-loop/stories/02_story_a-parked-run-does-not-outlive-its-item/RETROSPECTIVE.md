---
doc: retrospective
promotionFrom: 1
---
# 228/02 · Retrospective

## R1 · New arch legs run with the suite-registration control

**Kind:** near-miss · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

- **What happened:** Two FF-22803 legs cut `staleRunningRuns` out of the run store with an `indexOf`
  sentinel on the next declaration, which the suite-registration control (F-47-04-ARCH-2) refuses.
  02's recorded run did not name `acd-test-suite-registration`, so the red appeared only in 01's
  fix-round run. The legs now use the file's own `functionBody`.
- **Why:** New arch legs were run alone, without the controls that police how arch legs read source.
- **Lesson:** A story that adds arch legs runs `test/arch/testing/` with them. That is where the rules
  for how a leg may read source live.
- **Refs:** 228 STATE (228/01 fix round's recorded run); 228/R2.
