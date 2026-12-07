---
doc: retrospective
promotionFrom: 1
---
# 222/03 · Verify refuses a story owed a code review — retrospective

## R1 · A new dependency on the status door missed the binding, allow-list and inventory that pin it

**Kind:** mistake · **Area:** process · **Stage:** refine → build · **Owner:** architect · **Raised by:** developer (build) · **Recurs:** 210/01/R1 · **Promoted to:** none

**What happened:** The door reads the run records and the settings through injected readers, and
`item-status.mjs` now imports `node:path`. That moved the core binding that injects them
(`packages/core/src/application/bindings/commands/item-status.mjs`, `assemble.mjs`), the package
import allow-list (`test/bundle/yarn-installation.test.mjs`), the `work:status` descriptor in
`test/fixtures/application/command-inventory.json`, the all-practices verify golden and FF-7106's
tracked renders of `verify.md` and `review.md`. None was in the refined `files:`.

**Why:** Refine listed where the behaviour lives. These files pin a command's wiring and imports, and
none of them imports the changed module, so `aof test --suggest` does not reach them.

**Lesson:** A story that gives a work command a new injected reader or a new import names its core
binding, the package import allow-list and the command inventory in `files:`, beside every tracked
render of each bundle member it edits.

**Refs:** ../../STATE.md (Feedback, 222/03 declared files); ../../DECISIONS.md D25.

## R2 · The build's suite choice missed two controls that read directories and seam tables, and the grade went red

**Kind:** mistake · **Area:** process · **Stage:** build (grade) · **Owner:** developer · **Raised by:** grader (`work:grade`, 7 red) · **Promoted to:** none

**What happened:** The first build added the door's cases as a 12th file in `test/work/lifecycle/`,
over FF-11904's ceiling of 11, and named the hand-review flag `--code-review` in the review
procedure, which the grounding control refuses. Neither control was among the build's chosen suites,
so the grade run (875 s, run 20261207T084809373Z-0002) failed 7 cases and a fix round followed. The
door also turned a 222/02 fixture case red; 02's verify found it (222/02 F-02).

**Why:** The budget control reads directories and the grounding control reads a seam table. Neither
names a changed file, so `aof test --suggest` does not list them. The code-review fixture's verify
double runs the real `work:status`, and no 03 suite ran it.

**Lesson:** A story that adds a suite file runs `test/arch/testing/acd-source-directory-budget.test.mjs`.
A story that edits a review or verify procedure runs `test/arch/graph/acd-codebase-grounding-advisory.test.mjs`.
A story that adds a refusal at `work:status` runs `test/loop/work-loop-production-review-bound.test.mjs`.

**Refs:** ../../STATE.md (Feedback, 222/03 fix round); ../../VERIFICATION.md 222/02 F-02; ../../DECISIONS.md D18, D25.
