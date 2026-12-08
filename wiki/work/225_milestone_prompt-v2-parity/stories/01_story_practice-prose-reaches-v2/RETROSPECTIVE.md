---
doc: retrospective
promotionFrom: 3
---
# 225/01 · A practice's role prose reaches a version 2 session — retrospective

## R1 · A scenario stated today's behaviour without checking it

**Kind:** mistake · **Area:** contract · **Stage:** refine · **Owner:** qa · **Raised by:** developer (`aof:continue 225/01`) · **Promoted to:** none

**What happened:** Task 01's "A twin does not widen the runtimes a practice reaches" said
design-system "reaches Claude Code and Codex at both versions" and that an OpenCode-only version 1
project with it on "is still told `practice-no-effect`". Neither was true before the story:
design-system ships a template variant that reaches every runtime, so `practiceRuntimes` reports no
runtimes for it and the doctor never tells `practice-no-effect` for it. The build held the
scenario's intent instead, and flagged the wording.

**Why:** The scenario was written from the practice's brief (Claude-only, 198), not from what
`practiceRuntimes` answers for the whole practice.

**Lesson:** A scenario that states current behaviour as its baseline is checked against the code at
Contract: run the function the scenario names on the shipped bundle, and write what it answers.

**Refs:** STATE.md `## Feedback (for retro)` (2026-12-08, "wrong scenario, flagged and not edited");
`tasks/01_role-prose-reaches-the-v2-session.feature`.

## R2 · The declared sets missed the suites that enumerate a practice's fragments

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** developer (`aof:continue 225/01`) · **Promoted to:** none

**What happened:** `files:` lacked `packages/specification-by-example/test/discovery-fragments.suite.mjs`
and `packages/design-system/test/practice.suite.mjs`, each of which lists its practice's fragments
exactly, and the two files FF-7106 requires of a story adding a bundle member
(`packages/acd/assets/manifest.json`, `.codex/aof/workflows/workflow-contract.md`). `reads:` lacked
the audit's import seam. The build found all five by their failures.

**Why:** The sets were drawn from the code the change edits, not from the controls that census what
it adds.

**Lesson:** A story that adds a fragment or any bundle member declares, at Contract, the practice
package's own suites that list its members and the FF-7106 files. Search `test/` and the package's
`test/` for the practice folder's name before signing the contract.

**Refs:** STATE.md `## Feedback (for retro)` (2026-12-08, "declared sets short"); 127/01 R3.
