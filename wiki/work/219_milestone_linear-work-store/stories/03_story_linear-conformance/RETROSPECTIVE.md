---
doc: retrospective
promotionFrom: 1
---
# 219/03 · The work verbs, the loop and migration are verified against Linear — Retrospective

## R1 · The recovery path was tested for creates and not for updates

**Kind:** mistake · **Area:** code · **Stage:** verify · **Owner:** developer · **Raised by:** verifier (E7, live) · **Promoted to:** none

- **What happened:** a status write that never reached Linear left its item stuck. Every retry answered "retry", and resync found no conflict (F-12). F-02 had fixed the same path for a create two days earlier, and the build had fixed it for a link (STATE, 219/03 (b)). Each fix covered only the kind of write that had failed.
- **Why:** each was fixed where it was seen. Nobody asked which other writes reach the same "uncertain" branch.
- **Lesson:** when a fix lands in a branch shared by several kinds of write, add one case for each kind that reaches it, not only the one that failed.
- **Refs:** milestone VERIFICATION F-02, F-12; 219/01 task 07.

## R2 · The run was minted at the close, not before the code

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

- **What happened:** the story's run was minted only after the build. The move to in-review was refused because the story was still `not-started`, which is how the miss was found.
- **Why:** the build began straight from the plan, without the build door.
- **Lesson:** mint the run before the first edit. The status refusal is a late safety net, not the check.
- **Refs:** 219 STATE (219/03 run minted at the close).
