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

## Verification

- Three example maps passed doctor before task formulation. Eight features cover 24 mapped examples. Expanding the example tables gives 55 executable cases and two manual live checks.
- Milestone validation returned no findings. Milestone doctor and loop validation reported zero errors. Doctor could not join scenarios to an executed rubric report or confirm configured control runners. The two named architecture suites are imported by their test indexes. Implementation and live review evidence remain pending.
