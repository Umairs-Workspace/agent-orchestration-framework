---
doc: retrospective
promotionFrom: 1
---
# 219/02 · An operator can move an existing stream onto the selected board — Retrospective

## R1 · The near-miss recall ran after the build

**Kind:** mistake (recurring) · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Recurs:** 180/R2 · **Promoted to:** none

- **What happened:** the procedure runs the near-miss recall before any code is written. In 219/02 it ran after the build, and its five lines were judged against the finished code: four honoured, one irrelevant.
- **Why:** the build started straight from the contract, and the recall was taken as a review step.
- **Lesson:** take the near-miss recall before the first edit, so that a prior lesson can still change the build.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/02 recall).

## R2 · The suite choice missed FF-12706, which the next story caught

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer (219/04) · **Promoted to:** none

- **What happened:** `board-migration.mjs` filtered on `archived` outside the one live-row predicate. `test/arch/work/acd-next-walkers-exclude-archived.test.mjs` (FF-12706) catches that, but it was not in 219/02's suites, and it went red only in 219/04's run. The declared write set also missed the provider-boundary test, FF-12702's inventory and the runtime audit.
- **Why:** the arch controls read source text, so `aof test --suggest` does not reach them from a new module. The suites were chosen from the import scan.
- **Lesson:** for a new module, search `test/arch` for the concerns it touches (here, "archived" and `.number`) and run those controls in the same story, as TESTING.md asks.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/02 FF-12706, declared sets).
