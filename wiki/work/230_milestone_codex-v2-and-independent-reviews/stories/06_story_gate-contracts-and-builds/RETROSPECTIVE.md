---
doc: retrospective
updated: 2026-12-14
promotionFrom: 1
---
# 230/06 · Refinement pauses before contracts and every build checks the current review — Retrospective

## R1 · Bundle changes reached review with the install trees red

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The first build added the decision-review workflows to the bundle and changed
  the checkpoint prompts. It reached review on inline self-review while the golden install trees and
  the generated-sibling control were red. Verification then found 28 failing tree comparisons and a
  wrong sibling attribution.
- **Why** — The story's chosen suites did not include the golden lanes or `test/arch/bundle`. A
  bundle member has executable consumers that no importer scan reaches.
- **Lesson** — Before a story that changes a bundle member moves to in-review, run the golden lanes
  through `scripts/golden.mjs` and the `test/arch/bundle` controls, as TESTING.md's "ACD command prose
  and runtime rendering" row lists.
- **Refs:** `@finding-F-03`, `@finding-F-04` (230 VERIFICATION.md); repair `79f15119`.

## R2 · The plan's security review was owed but never run

**Kind:** near-miss · **Area:** process · **Stage:** build · **Owner:** product-owner · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The plan required `security-review`. The story was built by a session rather
  than the loop, so the loop's security lens never ran, and inline self-review leaves no record. 06
  cleared at verify only because its build was the newest. Sibling repairs had already made seven
  other stories' captures stale.
- **Why** — The security lens rides the loop's post-build review. A session-driven build has no step
  that runs it, and a capture goes stale once a later change lands inside its declared scope.
- **Lesson** — When a plan holds `security-review` and the build is session-driven, run the
  security-lens review drive for the story straight after its build, before any sibling commits
  into its declared scope.
- **Refs:** `@finding-F-15` (230 VERIFICATION.md); review run `20261214T134248844Z-0003`.

## R3 · A live check asked for wording a model does not repeat

**Kind:** misunderstanding · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** verifier · **Promoted to:** none

- **What happened** — E12 required "the unchanged finding keeps its answer" with live reviewers.
  In every live cycle the reviewer reworded its finding on the unchanged choice, so the answer was
  asked again and the line could not be shown.
- **Why** — The contract tied carry-forward to finding identity (ADR-007) and assumed a fresh
  reviewer would reproduce the same finding.
- **Lesson** — A live check should assert behaviour the system controls, not wording a model
  regenerates. Check carry-forward with a scripted identical report, and keep the live check to
  ordering, isolation and supersession.
- **Refs:** `@finding-F-22` (230 VERIFICATION.md); ADR-007.
