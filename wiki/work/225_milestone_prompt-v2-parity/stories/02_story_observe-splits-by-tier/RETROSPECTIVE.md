---
doc: retrospective
promotionFrom: 3
---
# 225/02 · The cost report counts a build helper's code as build — retrospective

## R1 · An example's figure was counted by a simpler rule than the one the story delivers

**Kind:** mistake · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** developer (`aof:continue 225/02`) · **Promoted to:** none

**What happened:** E9 expected about 23,960 inline output across 37 messages for story 00's session.
That is the whole session. R3, in the same example map, counts only the messages inside each run's
start and end, which gives 21,420 across 32 messages. The build flagged the contradiction and
edited neither; verify measured both figures from the transcript and corrected E9 (F-02).

**Why:** The figure was measured at Contract to prove the per-message rule (R4), by counting
distinct message ids over the file. The window rule (R3) was a second filter the measurement did not
apply.

**Lesson:** An example that quotes a measured figure computes it with every rule the story
delivers, not only the rule the example is about. Name the window or filter in the example's text.

**Refs:** `VERIFICATION.md` `## Findings` F-02; `EXAMPLES.md` E9.

## R2 · The declared write set named a test file the runner never runs

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** qa · **Raised by:** developer (`aof:continue 225/02`) · **Promoted to:** none

**What happened:** `files:` named `test/work/lifecycle/work-observe.test.mjs`, a native file the
array runner leaves unregistered (m43/04's `UNREGISTERED_BASELINE`). A case there would have gated
nothing. The build put the cases in a new registered suite, spread by the lifecycle index.

**Lesson:** Before naming a suite in `files:`, check its directory's `index.mjs` spreads it.
`TESTING.md`'s "Runners and native tests" section says why.

**Refs:** STATE.md `## Feedback (for retro)` (2026-12-08, "declared write set changed").
