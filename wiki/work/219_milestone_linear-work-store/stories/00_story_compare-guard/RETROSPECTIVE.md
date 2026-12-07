---
doc: retrospective
promotionFrom: 1
---
# 219/00 · A board that cannot refuse a stale write is still guarded — Retrospective

## R1 · The edit to an audited module left the runtime audit stale, and the suite choice missed it

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer (219/02) · **Recurs:** 160/07/R3 · **Promoted to:** none

- **What happened:** 219/00 changed `packages/work/src/store/board-definition.mjs`, whose source digest `scripts/workspace-runtime-audit.json` pins. The story's suites did not include `test/bundle/core-workspace.test.mjs`, so the stale digest was found and repaired only in 219/02.
- **Why:** the runtime audit digests whole files and no importer scan reaches it, so `aof test --suggest` does not name it.
- **Lesson:** when a story edits a module listed in `scripts/workspace-runtime-audit.json`, update the digest and run `test/bundle/core-workspace.test.mjs` in the same story.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/00 suite choice); 219/02 declared write set.

## R2 · The declared write set missed the recorded Azure transport

**Kind:** mistake · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** the build changed `test/golden/fixtures/work-stream/board-adapter.mjs` so its request log names a batch read's IDs and a write's guarding revision, which E11 needed. The file was not in `files:`, and `file-adapter.mjs` and the ARCHITECTURE fitness functions were read but not in `reads:`.
- **Why:** the contract was drawn from `aof graph impact` and the 209 stories' declarations. Neither shows that a scenario asserting on request order needs the recorded transport to log more.
- **Lesson:** when a scenario asserts on the requests a recorded board receives, declare that board's transport fixture in the write set.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/00 declared sets); 219/00 task 01 E11.
