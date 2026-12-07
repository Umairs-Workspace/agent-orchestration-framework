---
doc: retrospective
promotionFrom: 1
---
# 219/08 · Completing a milestone leaves no second copy of what Linear holds — Retrospective

## R1 · The build began before its run and its recall

**Kind:** mistake (recurring) · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Recurs:** 219/02/R1 · **Promoted to:** none

- **What happened:** the run was minted and the near-miss recall taken after the build, in the same session (run `20261206T153008755Z-0001`, recall `fefdf6bf-c9d4-49d5-80f2-ff6174785a61`). The verdicts were given against finished code.
- **Why:** this is the fourth 219 story with the same slip. Only 219/05 took the recall first.
- **Lesson:** mint the run and take the recall before the first edit. A recall judged after the build can no longer change it.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/08 process slip).

## R2 · The plan's order met the move engine's

**Kind:** near-miss (decision) · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

- **What happened:** PLAN deleted the board-held files before the move. The move engine enumerates drivers by their record documents, so a folder already cleared of them could not be moved. The order is now push, check, move, then delete at the archived paths.
- **Why:** the plan was drawn without reading `packages/work/src/archive.mjs`, which was outside the declared read set.
- **Lesson:** when a plan reorders steps around an existing engine, read how that engine finds its inputs before fixing the order.
- **Refs:** 219 STATE (219/08 build decisions; declared read set incomplete).
