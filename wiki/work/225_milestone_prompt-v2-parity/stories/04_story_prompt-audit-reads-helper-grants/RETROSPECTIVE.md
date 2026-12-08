---
doc: retrospective
promotionFrom: 3
---
# 225/04 · The prompt audit catches a helper told to run what it cannot — retrospective

## R1 · The write set stopped at the package, and missed core's assembly and the import allow-list

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** developer (`aof:continue 225/04`) · **Promoted to:** none

**What happened:** Routing a helper differently from a role needed the helper list on the audit
command's factory, which core assembles, so two core bindings (in `reads:` only) had to pass
`HELPER_AGENTS` through. The routing's new `@aof/contracts/agent-mode` import met the package import
allow-list in `test/bundle/yarn-installation.test.mjs`, which `TESTING.md` names for exactly this
change and neither set did.

**Lesson:** When a story changes a factory's inputs in a workspace package, its `files:` includes the
core binding that assembles it. When it adds an import, `files:` includes the allow-list suite.
`TESTING.md`'s area table lists both.

**Refs:** STATE.md `## Feedback (for retro)` (2026-12-08, "the declared write set was incomplete, by
three files").

## R2 · The near-miss recall ran after the build

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer (`aof:continue 225/04`) · **Promoted to:** none

**What happened:** The recall meant to inform the build ran at the review close, so its verdicts
judged a finished build. 05 and 06 slipped the same way.

**Lesson:** Run the near-miss recall before the first edit. A recall after the build is a check on
the build, and cannot change it.

**Refs:** STATE.md `## Feedback (for retro)` (2026-12-08, "process slip").
