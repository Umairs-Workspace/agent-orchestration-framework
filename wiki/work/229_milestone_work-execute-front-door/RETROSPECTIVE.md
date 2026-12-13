---
doc: retrospective
promotionFrom: 1
---
# 229 · Retrospective

## R1 · Story lanes that skip the repository-wide controls leave their reds for verify

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** product-owner · **Promoted to:** none

- **What happened:** At verify, running every `test/arch` control over the fix's reach found 17 reds in code 229's
  earlier stories wrote (F-10). They included `test/loop/plan/`, whose index was reached only through
  `test/loop/index.mjs`, so the registry never ran 229's main suites. Each story had passed its own lane.
- **Why:** A story lane selects the story's suites and the controls its plan names. The controls that sweep the
  whole tree (one home for a map, one enumerator, registry reach, silent catches) are selected by no story.
- **Lesson:** A story that touches `packages/` runs the whole `test/arch` set before it moves to review. That takes
  minutes, and the milestone's verify otherwise pays for every story at once.
- **Refs:** 229 VERIFICATION `@finding-F-10`; 228's pre-gate sweep (VERIFICATION F-08 to F-10).

## R2 · A verify-time check is a scenario nobody wrote

**Kind:** near-miss · **Area:** contract · **Stage:** build · **Owner:** product-owner · **Raised by:** product-owner · **Promoted to:** none

- **What happened:** 229/04's and 229/05's builds recorded "a live range start" and "the live behaviour of the
  range's lanes" as verify-time checks. The first live start at verify failed (F-01), and so did a member's own
  halt (F-02). Two stories were in review on a path no case had run.
- **Why:** The suites stood in for the child, the dispatch and the lane commit, and the gap was written down as a
  note rather than as a contract.
- **Lesson:** When a build cannot run a production path in its suites, write that path as a scenario with a real
  child (on a cheap runtime if need be), or keep the story out of review until it is run.
- **Refs:** 229 VERIFICATION `@finding-F-01`, `@finding-F-02`, and the live evidence under `## Verification evidence`.
