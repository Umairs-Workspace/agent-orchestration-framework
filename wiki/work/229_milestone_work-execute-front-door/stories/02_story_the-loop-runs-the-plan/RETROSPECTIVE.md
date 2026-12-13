---
doc: retrospective
promotionFrom: 1
---
# 229/02 · Retrospective

## R1 · A promise only in the narrative is not built

**Kind:** misunderstanding · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** architect · **Promoted to:** none

- **What happened:** Task 01's narrative and its example map's Q2 said a run keeps the steps and budgets it
  started with ("pinned for the run"). No scenario asserted it. The build pinned only the session choices,
  and the review found steps and caps re-read from `plan.json` at every decision.
- **Why:** The clause lived in the feature's "In order that" text and in an answered question, which no step
  definition reads.
- **Lesson:** Write every promise a feature's narrative or example-map answer makes as a scenario, or take it
  out. A promise with no scenario is not part of the contract.
- **Refs:** 229 VERIFICATION `@finding-F-03`; 229/ADR-003 §4.

## R2 · Search the source pins before a fix round's run

**Kind:** near-miss · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

- **What happened:** The review-close fixes changed lines that arch controls pin by text (FF-12404 legs 7 and 9)
  and added an import that FF-5301's reach ceiling counts. The fix round's `aof test --failed` stopped
  `test-fix-stopped` on the new reds, and a second named run was needed.
- **Why:** The fix was checked against its behaviour suites, and the text pins on the changed lines were not
  looked for.
- **Lesson:** Before a fix round's run, search `test/arch` for the literal lines and imports the fix changes,
  and amend those pins in the same round.
- **Refs:** 229 STATE `## Feedback (for retro)` (229/02 · process, the review close's run).
