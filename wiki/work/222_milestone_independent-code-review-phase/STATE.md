---
doc: state
---
# 222 · The loop runs an independent code review after continue, on either runtime, with its own model — State

## Progress

- Framed 2026-12-06 from the operator's discussion after 221's sign-off. Milestone 221 is recorded as done.
- Refined 00–02 on 2026-12-06; story 03 was added the same day for verify's requirement. Build order is 00 (pinned execution plan and opt-in), 01 (cold review and findings), 02 (dispatch, recovery and update acceptance), then 03 (verify's refusal and the skip). The contracts are ready for one operator review.

## Notes & decisions

- 2026-12-06 (operator): review is a loop phase outside continue, so the loop can run more than one
  review-and-fix pass. It is not part of verify.
- 2026-12-06: the reviewer reuses `aof:review` and the existing `work:drive-review` driver and
  review-gate cycle rather than building new ones. Measured: the drive refuses Claude, and review
  borrows continue's session settings (`sessionPhaseOf`). In the parts of the loop read, nothing
  dispatches `review` automatically.

- 2026-12-06 (operator): code review is opt-in. A `work.agents.codeReview` block in settings, or
  `--model code-review=<model>[:<effort>]` on one loop run, turns it on. The name is `code-review`,
  because "review" alone is ambiguous.
- 2026-12-06 (operator): once code review is required, verify stops on a story without a clean code
  review. `aof:verify <story> --skip-code-review "<reason>"` overrides it for that story.
- 2026-12-06 (operator): code review is a story-level function. It runs when continue completes a
  story. A milestone is never code-reviewed, and `--skip-code-review` is refused on a milestone ref.
- 2026-12-06: these decisions changed the SPEC scope, ADR-001, ADR-003 and story 02's order outline,
  added story 00's enablement task and story 01's drive refusal row, and added story 03 (ADR-004).
  Story 03's contract was authored with those changes and refined on its own on 2026-12-06.
- 2026-12-06 (operator, 222/03 Q1): a clean `aof:review` of a story the operator built (manual or
  teach) counts as its code review at verify. `aof:review` records that verdict in the shape the
  loop's code review persists, so story 03 takes the review command into its write set.
- 2026-12-06 (operator, 222/03 E9): `--no-code-review` on a loop run does not exempt its stories
  when settings carry `work.agents.codeReview`. Verify still refuses them until they are reviewed or
  skipped with a reason.
- During refinement on 2026-12-06 the Claude direct-drive refusal was reproduced with a dry run. Existing continue status writes, wave settlement and historical three-phase execution envelopes all affect delivery. See [research](RESEARCH.md).
- Engineering defaults are field-by-field inheritance from continue, including historical pinned choices, and a validated run-scoped report tied to the reviewed change. A completed review and an admitted fix use separate counts. [Architecture decisions](ARCHITECTURE.md)
- The SPEC and the existing gate policy settled finding ownership, automatic fix admission and the handoff to verify. No business question is pending.
- 2026-12-07 (222/00 build, run 20261207T013212223Z-0000): code review is a fourth, optional `review`
  phase of the execution plan, pinned only when on; the declaration records `codeReview` when on or
  turned off by flag. `executionForPhase(plan, "review")` and the new `phaseChoiceOf` answer a plan with
  no review entry with its recorded continue choice, which is the seam story 01's drive reads. The
  four autonomous decisions are D1–D4 in [DECISIONS](DECISIONS.md). Near-miss recall returned nothing.

- 2026-12-07 222/00 review (solo, inline; gate ladder clean — validate PASS, doctor exit 0 with
  stream-wide warnings only). Structural: the code-review resume rule had landed in
  `work-loop/…/runtime-invocation.mjs` as `resumedCodeReview`, outside FF-15402's owner of execution
  choices and resume policy — fixed in the item: it is now `resolveCodeReview(config, { recorded })` in
  `execution/src/runtime-selection.mjs`, and FF-15402's pin names both helpers. Behavioural: every
  @executable scenario of tasks 00–02 runs through the real `work:loop` door (dry-run, launch,
  declaration, resume) or its plan resolver, green on the final tree. Craft (nit, kept): the loop door
  strips the resolver's `<path> (flag): ` prefix by pattern to speak the command-error contract.
- 2026-12-07 222/00 grade round 1 (work:grade, 9 of 2609 cases red, all this story's): the loop's
  new `noCodeReview` property and the code-review narrate line moved FF-5508's and FF-12602's pins,
  the command inventory snapshot, the narration suite's in-flight class (three cases), the shell's
  2370-line bound (129/04), and the new suite file put `test/loop` over FF-11904's ceiling. Fixed in
  the item: the pins, the in-flight class and the inventory's `work:loop` entry moved by their own
  succession rule; the cases were folded into `loop-command-refusals.test.mjs` instead of raising the
  ceiling; the probe state reuses the engine's `declaredCodeReview` instead of restating it, and the
  shell bound was raised 2370 -> 2379 with its reason for what only the shell can pass.

## Feedback (for retro)

- 222/00: the declared `files:` set missed what a new loop flag and a new narrate line always move —
  the closed-schema pins in `test/loop/loop-command-probe.test.mjs`,
  `test/arch/loop/acd-loop-narrates-in-flight.test.mjs` (FF-12602 legs 2 and 4) and
  `test/arch/loop/acd-loop-level-l3-gated.test.mjs` (FF-5508), and the `work:loop` entry of
  `test/fixtures/application/command-inventory.json` — plus `test/loop/loop-command-refusals.test.mjs`,
  where the loop-level scenarios live. The build's first pass added them as a new
  `test/loop/loop-command-code-review.test.mjs`; the grade (FF-11904, `test/loop` at its ceiling of
  69) refused that, and the cases were folded into the per-phase session suite they extend (143/03's
  `loopCommandSessionTests` subject), so the ceiling stays where it is. Refine should have listed
  these; a story that adds a loop flag can name them from this note.
- Pre-existing, not 222/00's to fix (labelled by `aof test` as failing on the base too):
  `204/00 task02 — the TOML merge places a top-level setting before the first table when the file is
  absent` and `… when the file holds a user's top-level key and server`
  (`packages/core/test/codex-ownership.suite.mjs`); `application/closing an application stops its
  owned HTTP server and preserves the other instance` (`test/command/application-assembly.test.mjs`).

## Verification

- Three example maps passed doctor before task formulation. Eight features cover 24 mapped examples. Expanding the example tables gives 55 executable cases and two manual live checks.
- Milestone validation returned no findings. Milestone doctor and loop validation reported zero errors. Doctor could not join scenarios to an executed rubric report or confirm configured control runners. The two named architecture suites are imported by their test indexes. Implementation and live review evidence remain pending.
