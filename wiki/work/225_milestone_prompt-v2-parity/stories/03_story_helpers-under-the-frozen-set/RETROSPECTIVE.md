---
doc: retrospective
promotionFrom: 3
---
# 225/03 · The frozen set protects the version 2 helpers' tool grants — retrospective

## R1 · A shared loader learned a second input, and a sibling's fixture did not

**Kind:** mistake · **Area:** process (testing) · **Stage:** build · **Owner:** developer · **Raised by:** product owner (`aof:verify 225`) · **Promoted to:** none

**What happened:** This story made every version 2 `loadBundle` merge the shipped frozen-set
overlay. 225/01's task 00 fixture loads a fixture bundle at version 2 through its own prompt overlay
(`readOverlay`), which installs no helpers, so the shipped frozen-set overlay now scoped agents the
fixture never installs. Six of 01's cases went red with `frozen-set-compile-refused`. Neither story's
lane ran the other's suite after both had landed; the milestone's combined run found it (F-01). The
fix was one line in the fixture: pass `readFrozenOverlay` too.

**Why:** 01 and 03 were sequenced because both write `bundle.mjs`, but the sequencing guarded the
write, not the meaning. `aof test --suggest` names `bundle-compose.suite.mjs` for a `bundle.mjs`
change; 03's lane did not include it.

**Lesson:** When a story makes a loader read a new input, every test seam that replaces a sibling
input (here `readOverlay`) must replace the new one too. Search for the sibling seam's callers, and
run the suites `--suggest` names for the loader before review.

**Refs:** `VERIFICATION.md` `## Findings` F-01; `packages/core/test/bundle-compose.suite.mjs`
(`versionFixture`).

## R2 · A new bundle file met a tree census no declared set named

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** developer (`aof:continue 225/03`) · **Promoted to:** none

**What happened:** The overlay under `packages/acd/assets/` meets the census in
`test/bundle/bundle-asset-manifest-complete.test.mjs`, which reads the git index, so an untracked
bundle file is red there. Neither `reads:` nor `files:` named it. The build marked the file
intent-to-add (`git add -N`) and re-ran the census with `--fresh`, since the index is not part of
the recorded content.

**Lesson:** A story that adds a file under a package's `assets/` declares the asset census, and
stages the new file before running it.

**Refs:** STATE.md `## Feedback (for retro)` (2026-12-08, "the declared read set was incomplete").
