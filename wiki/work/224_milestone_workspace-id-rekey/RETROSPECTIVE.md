---
doc: retrospective
promotionFrom: 1
---
# 224 · A duplicate workspace id can be moved onto the canonical one — retrospective

The stories' own lessons live in their folders (00–03 `RETROSPECTIVE.md`). These are the lessons
the milestone as a whole taught.

## R1 · The milestone's acceptance depended on machines the operator does not verify on

**Kind:** mistake · **Area:** process · **Stage:** refine (frame → refine, held at verify) · **Owner:** product-owner · **Raised by:** operator (verify, 2026-12-08) · **Promoted to:** none

**What happened:** The SPEC set the bar as "on the Windows control node and on a worker" and
listed those machines under `## Dependencies`, because "this standalone MacBook holds no duplicate
ids". Refine carried that into 224/03's E10, and verify held the milestone open on it. The operator
rejected the hold outright. E10 was rewritten to this node: a real duplicate was seeded in the live
stores by publishing a scratch project unpinned and then pinned, and the live rekey ran here and
passed (m224/03/R1).

**Why:** The frame read the deploy rules' description of other nodes as the verification target,
and read "no duplicate here" as a reason to go elsewhere. It could have created the condition here.

**Lesson:** A milestone's bar and every scenario under it are met on the node the operator
verifies on. A SPEC `## Dependencies` entry naming another machine is a defect at frame time.

**Refs:** STATE.md (Progress); VERIFICATION.md (224/03 evidence, E10).

## R2 · Six whole-tree reds reached verify because no story ran `test/arch` whole

**Kind:** mistake · **Area:** process · **Stage:** build (review) · **Owner:** developer · **Raised by:** verifier (pre-gate sweep) · **Recurs:** 222/R2 · **Promoted to:** none

**What happened:** All four reviews ran their own suites and the milestone's three FFs. The verify
sweep (all of `test/arch` with the usage and count suites, 3,351 cases, 16 min) was red on six
cases, all 224's own (F-03 to F-08). Earlier, 224/00's loop-directory red had already reached
224/02 the same way (m224/00/R1). Every story's `files:` also missed the source-directory budget
(m224/00/R2).

**Lesson:** A story that adds a verb, a store writer, or files in budgeted directories runs the
whole of `test/arch` before its review closes. The sweep costs minutes, against an hour-long gate
that would otherwise find the same reds.

**Refs:** VERIFICATION.md (Findings, Pre-gate sweep).

## R3 · An override carried a known red to the next gate

**Kind:** mistake · **Area:** process · **Stage:** verify (gate) · **Owner:** verifier · **Raised by:** verifier (regression gate, 2026-12-08) · **Recurs:** 222/R3 · **Promoted to:** none

**What happened:** 224's gate was red on two test waits that lost to a macOS `node` boot stall
(VERIFICATION F-09). One of them, 69/04's dispatch atomicity case and its "executed -1" unit, was
already in 222's red row. 222's override listed the causes it fixed, and this one was not among
them, so it reached 224's gate unchanged and cost a second diagnosis.

**Lesson:** An override's reason accounts for every red in the row it overrides: each one is fixed,
or named as carried with its finding. A red row is read whole, not only for the causes that were
fixed.

**Refs:** VERIFICATION.md (F-09, Regression gate); ../222_milestone_independent-code-review-phase/REGRESSION.md.
