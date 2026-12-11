---
doc: retrospective
promotionFrom: 1
---
# 228/05 · Retrospective

## R1 · After a mechanical rename, diff every changed comment and discovery pattern against HEAD

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** architect · **Promoted to:** none

- **What happened:** The build's find-and-replace turned comments that quote old paths and recorded
  measurements (`packages/core/src/commands/loop-record.mjs`, a recorded `wiki/work/loops.md is
  STALE` red) into paths that never existed. It also narrowed four registry-family gates (FF-5201,
  FF-5202, FF-7810, 79/01) to a closed `controls-(?:show|map|check)` list, so each discovery equalled
  its expected literal and could not fail. Review caught both.
- **Why:** The sweep treated every occurrence of the old name as a live reference, history included.
- **Lesson:** After a mechanical rename, diff every changed comment and every discovery pattern
  against HEAD before review. History keeps its old names, and a gate's pattern must still be able
  to fail.
- **Refs:** 228 STATE `## Feedback (for retro)` (228/05).

## R2 · A hard rename needs a loud error at the stranded old location

**Kind:** near-miss · **Area:** architecture · **Stage:** build · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** ADR-006 reads only `.aof/controls/`. A workspace on the new aof that had not run
  `aof work update` got "No control registry is declared", and `aof work controls check` exited 0:
  a hard gate passing on nothing. The build added `registry-unmoved`, an error naming the update.
- **Why:** The ADR planned the move and not the window before it.
- **Lesson:** A hard rename with no alias names what a reader at the old location sees before the
  migration runs, and makes it an error.
- **Refs:** ARCHITECTURE ADR-006 §4; 228 STATE `## Feedback (for retro)` (228/05).
