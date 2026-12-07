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
- 222/01 built 2026-12-07 (run 20261207T040632426Z-0000, solo, autonomous; decisions D5-D12).
  `aof work drive review` runs the installed review procedure cold on its own runtime: Claude through
  the PTY driver, Codex through a fresh app-server thread. It types a `## REVIEW PASS` block (the story,
  build run, change and review run identifiers, plus the report file), the change captured between
  two `treeKey` snapshots and, on a delta pass, the prior Blockers. The verdict comes only from the
  report, validated in `packages/work-loop/src/review-result.mjs`, and lands on the review run's
  `brief.reviewResult` through the new `runs.recordReviewResult`. A review that edits outside
  `.aof/` or the work dir, or leaves no valid report, is incomplete. Solo review lenses (architect,
  QA, craft): one Important fixed in the item (repository control characters, such as an ESC that
  closes the bracketed paste, were typed into the Claude PTY verbatim; now shown as U+FFFD) and one
  Nit fixed (`readBuildBaseline` renamed `snapshot`). One Nit left open, under the bar: the handoff
  removal's `rm(...).catch(() => {})` reports nothing, which is harmless because each file is keyed
  by its run. Controls moved, each with its reason in place: FF-5307 re-pin of `runs.mjs`; FF-5301
  facade reach 197 -> 200; work-loop import allow-list for the new leaf; the `packages/work-loop/src`
  directory budget 15 -> 16. FF-16004 is held by importing the leaf lazily.
- 222/01 grade round (run 20261207T051851049Z-0001): two `work:grade` cases were red and are fixed in
  the item. (1) FF m42-item-3: the handoff removal's `.catch(() => {})`, the Nit left open by the solo
  review, is a silent catch; it now reports `review-result-cleanup-failed` through the drive's
  `reportDegrade`. (2) arch/15 ADR-005: `aof work drive review --model gpt-5-codex --json` answered
  `unsupported-model` instead of `runtime-asset-missing`, because the review plan probed Codex's
  capabilities (starting its CLI) before the free native-asset preflight. A review that lands on Codex
  now checks its installed assets first, and only then probes.
- 222/02 built 2026-12-07 (run 20261207T060415320Z-0000, solo, autonomous; decisions D13-D17). With
  code review on, a loop-built story crosses to verify only through a clean independent pass. The
  stage is `settleCodeReview` in the ladder (`packages/work-loop/src/cycle.mjs`), after the cheap rungs
  are clean. It drives `review` in a fresh session (a lane's as its own child, `--review <file>`) and
  reads the validated verdict. The decision goes through the engine's `decideCodeReviewVerdict` →
  `decideReviewGate` (configured cap, reproduced-Blocker exception, `MAX_REVIEW_ROUNDS`,
  non-decreasing stop) and is recorded on the review run as `brief.reviewDecision` before it settles.
  A clean pass, or one with only Important and Nit findings, moves the story to in-review through
  `work:status`. A Blocker re-drives continue through the existing fix transport, and the next pass is
  a delta over the admitted Blockers. A resume reads what is owed from the records
  (`decideCodeReviewOwed`): a pass never started, a stranded reviewer (reclaimed and retried as the
  same lineage), an admitted fix, or a clean verdict whose status write was lost. Each is finished
  once, with no rebuild. The maker learns to leave the status move through `AOF_LOOP_CODE_REVIEW=1`;
  step 6 of continue says so on all three runtimes. The loop's build baseline now comes from
  `treeKey`, which discharges 222/01's FF-19004 note. Solo review lenses (structural, behavioural,
  craft): one defect found and fixed in the item. A failed review run rolled its story back to
  not-started through the run-failure reactor (D15). Two counting fixes were also made: the narrated
  and the delta-pass Blocker counts are per admitted defect, not per lens. Open, under the bar: the
  Codex continue's `AOF_LOOP_CODE_REVIEW` (the native drive's env) has no automated case; E13's live
  witness covers it. Tests: 13 scenario cases plus 10 outline rows and 2 env cases in
  `test/loop/work-loop-production-review-bound.test.mjs`; E11 in `test/golden/work-update.test.mjs`;
  FF-22202 and its planted-defect check in `test/arch/loop/acd-loop-cap-single-home.test.mjs`. The
  @manual E12/E13 live witnesses are the operator's.
- 222/02 grade round (run 20261207T073207577Z-0001): two `work:grade` cases were red, both on
  the new FF-22202 check, and are fixed in the item. (1) FF-5311 REG-MUT-10: its two names lacked
  the traceable `arch/<n> FF-<id> (…)` prefix; they are now `arch/222 FF-22202 (…)`. (2) F-47-04-ARCH-2:
  it cut `codeReviewDecision` with an `indexOf("});")` sentinel end; it now takes the
  `decideCodeReviewVerdict({…})` argument block through `matchedBraceBody` and reports NOT FOUND when
  the cut cannot be made.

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
- 222/01: the declared `files:` missed the controls a new run writer and a new work-loop module
  always move: `test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs` (FF-5307 digest of
  `runs.mjs`), `test/arch/session/acd-session-driver-mesh-blind.test.mjs` (FF-5301 reach count),
  `test/bundle/yarn-installation.test.mjs` (the per-file import allow-list),
  `test/arch/testing/acd-source-directory-budget.test.mjs` (`packages/work-loop/src` at its
  ceiling), `test/loop/index.mjs` (suite registration) and `test/loop/loop-autonomous-flag.test.mjs`
  (213/04 pinned review's refusal of `--autonomous`, which the 222/01 outline reverses). A story that
  adds a run writer or a work-loop module can name these from this note.
- 222/01: the near-miss memory recall ran after the build, not before it (empty block, recall
  9819a063 recorded with no verdicts). Nothing was missed this time, but the step is easy to drop
  when a phase resumes across a context compaction.
- 222/01: `packages/work-loop/src/commands/loop.mjs` `readBuildBaseline` is still the baselined second
  producer of the write-tree key (FF-19004). The review now snapshots through `record.mjs` `treeKey`,
  so the loop's baseline could route through it too and retire the exception. That belongs to 222/02,
  which wires the loop to the review drive.
- Windows checkout drift, pre-existing and not 222/01's: `aof work update` on this CRLF checkout
  re-renders 18 committed copies (CR from committed fragments under
  `packages/specification-by-example/assets/fragments/discovery/`, and backslash paths in
  `.aof/aof.apply-journal.json`), so `192/02 01 this checkout's committed copies are what the bundle
  renders` and `… milestones 134, 135 and 136 still hold` fail here on the base too, and the
  work-init golden lane reports journal and codex-toml drift on `default`, `codex` and
  `all-practices`. 222/01 kept only its four review copies and their lock and journal hashes.
- 222/02: the declared `files:` missed four sources and one helper. `packages/work/src/effects.mjs`
  (the D15 defect), `packages/core/src/application/bindings/loop/child-drive.mjs` (the review
  transport's path, bound like the fix file's) and `test/support/loop/code-review-fixture.mjs` were
  undeclared. So were the controls the change moves: FF-12602's ladder narrate count (5 -> 7),
  FF-5307's `runs.mjs` digest, FF-19004's baseline (it shrinks), FF-21304's forwarder exemption and
  the `test/support/loop` budget note. FF-7106 asked for continue's tracked renders
  (`.agents/skills/aof-continue/SKILL.md`, `agents/openai.yaml`,
  `.codex/aof/workflows/workflow-contract.md`). All were added to 02's `files:`.
- 222/02: FF-7106 is still red for stories 01 and 03. Their `files:` declare `review.md`/`verify.md`
  without those members' tracked renders (`.agents/skills/aof-review/…`, `aof-verify/…`,
  `.codex/aof/workflows/workflow-contract.md`). Those are their own records, left for them.
- 222/02: the Codex continue procedure is its own variant section (`variant:procedure-continue` in
  `packages/acd/assets/variants/codex/workflow.md`), not a render of `commands/continue.md`. A
  procedure-text change has to land in both, and the manifest must be regenerated
  (`scripts/generate-bundle-manifest.mjs`) before `work update` re-renders the Codex copy.
- 222/02: a test registry that falls through to the application's own `work:drive-*` launches a real
  session. A probe hung on a real milestone `refine` until every drive id was stubbed. Code-review
  fixtures stub every `work:drive-` id.
- Windows checkout drift, still pre-existing (see the 222/01 note above): 178/02 E5 (lock hash of
  `.claude/agents/aof-architect.md`), both 192/02 cases and seven 203/01 work-init golden cases
  (backslash paths in `aof.apply-journal.json`, codex toml) fail here on files 222/02 did not touch.
  222/02 kept only its five continue/loop copies and their lock and journal hashes.
- 222/03: the declared `files:` missed the core binding that injects the door's run reader and settings
  reader (`packages/core/src/application/bindings/commands/item-status.mjs`, `assemble.mjs`), the
  package import allow-list (`test/bundle/yarn-installation.test.mjs`, item-status now imports
  `node:path`), the command inventory (`test/fixtures/application/command-inventory.json`, the
  `work:status` descriptor), the all-practices verify golden, and FF-7106's tracked renders
  (`.agents/skills/aof-verify|aof-review/SKILL.md` and `agents/openai.yaml`,
  `.codex/aof/workflows/workflow-contract.md`). All were added to 03's `files:`.
- 222/03: `test/fixtures/application/command-inventory.json` was red on the base for 222/01's drive
  `--review` flag (five `work:drive-*` descriptors). 03 regenerated those entries with its own, so
  `application/registration preserves every descriptor` is green again.
- 222/03, pre-existing (labelled so by `aof test`): `arch/71 FF-7106` still names 222/01's STORY.md
  (`.agents/skills/aof-review/agents/openai.yaml`, `.codex/aof/workflows/workflow-contract.md`), 01's
  own record; `application/closing an application stops its owned HTTP server …` and
  `core-workspace/copied core runs …` need `apps/ui/dist`, which a dispatch worktree lacks.
- 222/03, pre-existing on the base and not this story's: `workspace-boundaries`
  (`packages/execution/src/codex-app-server.mjs` child process), `204/00 task02` TOML merge (×2),
  `179/02 no other runtime renders teach` (teach.md render drift), and the 198 and 212 rows already in
  the loop's baseline.
- 222/03 fixed at the close: `149/03 nothing in the repository still points at the removed command
  [README.md]` was red on the base, because README has named `work.agents.codeReview` since 222/00 and
  the check forbade any `codeReview`. 149 removed `work.codeReview` (with `autoComplete`), a different
  key, so `packages/core/test/bundle.suite.mjs` now refuses only that key (and a `work.codeReview`
  block in the config JSON).
- 222/03 fix round (grade): two controls the first build's chosen suites missed. FF-11904's
  `test/work/lifecycle` row (ceiling 11) refused a 12th file; its own text sends the next case to the
  status suite, so the door's cases are now `workCodeReviewDoorTests` in
  `test/work/work-item-status-lifecycle.test.mjs`. And the grounding control refuses `code-review` in
  the review procedure, so the hand-review flag is `--reviewed` (D18). Neither suite named a changed
  file to `aof test --suggest` (the budget test reads directories, the grounding test a seam table),
  so a story that adds a suite file or edits review.md should run both by hand.
- 222/02 verify (2026-12-07): two of 02's own cases were red on HEAD, and both were fixed in the
  item (VERIFICATION F-01, F-02). FF-22202's plant anchor spans `\n`, so it failed on this CRLF
  checkout and passed in the LF lane. The legacy-story outline row broke when 222/03's door, merged
  after 02, refused the fixture verify double's real `done`. A control that anchors across lines
  should read its sources LF-normalised. A story that adds a refusal at `work:status` should run the
  code-review fixture's suite. Pre-existing on the base and labelled so by `aof test` (Windows
  journal drift): the 13 `203/02` cases of `test/golden/work-update.test.mjs` (task00 E1, E2 ×5,
  task01, task01 E4, task02, E7–E10).
- 222/02 live witnesses (2026-12-07): the first live runs found two blockers that every fixture
  missed, because a fixture's commands are one line and its doubles copy identifiers exactly. F-03:
  the Codex turn text sent the review's launch command twice, which put it over 64 KiB. F-04: a real
  reviewer shortened the change id and its whole review was recorded stale. A Codex-path change that
  lengthens the launch text should test it at real sizes (the installed role plus a full typed diff).
  An identifier a model must echo should be named whole in the prompt. Witness setup lessons: a
  hand-written story needs `reads:`/`files:` or the maker stops before building. A loop `--resume`
  does not carry `--no-repair`. A failed review halts `run-not-retryable`, and resume hands that to repair.

## Verification

- Three example maps passed doctor before task formulation. Eight features cover 24 mapped examples. Expanding the example tables gives 55 executable cases and two manual live checks.
- Milestone validation returned no findings. Milestone doctor and loop validation reported zero errors. Doctor could not join scenarios to an executed rubric report or confirm configured control runners. The two named architecture suites are imported by their test indexes. Implementation and live review evidence remain pending.
