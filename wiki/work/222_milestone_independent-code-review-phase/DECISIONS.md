---
doc: decisions
---
# Decisions

## D1 · How does the plan carry code review, and where is "on" recorded?

- **Settles:** 222/00 task00 R1, task02 E10
- **Decision:** Code review is a fourth, optional `review` phase of the execution envelope, present exactly when code review is on (a v1 envelope gains `phases.review`; a review on another runtime makes the plan mixed with its own `phaseExecutions.review`). A plan with code review on is always resolved and pinned. Whether it is on is a declaration key `codeReview: { on, source }`, appended before `execution` only when it says something a resume must keep: on, or off by `--no-code-review`. Off by default records nothing. The operator's word stays `code-review` / `codeReview`; the plan key is `review`, the phase `aof work drive review` already drives.
- **Evidence:** ARCHITECTURE.md#ADR-001; packages/work-loop/src/engine.mjs (`autonomous` is appended only when true — the precedent for a conditional declaration key); test/loop/loop-command-board-state.test.mjs and seven other suites pin the thirteen-key declaration shape; `aof work advise --show --json` answered `disabled` (session c421e9b8-8650-4bfb-8609-4e592633dfc1 2026-12-07T01:40Z)
- **Why:** ADR-001 asks for review as a phase of the execution plan that resumes with it, and for the declaration to record whether code review is on. A conditional key keeps every existing declaration and probe shape unchanged for the default (off) case, as `autonomous` did. No advisor was configured, so this was decided from the record.
- **Taken:** run 20261207T013212223Z-0000

## D2 · A declaration that recorded no code-review state: on or off on resume?

- **Settles:** 222/00 task01 E5
- **Decision:** A declaration with no `codeReview` key (written before 222, or started with code review off by default) resolves on/off as a fresh start would — current settings, or this resume's flag. Its review choice is the recorded continue choice, runtime included, and never the configured review model. The record is not rewritten.
- **Evidence:** ARCHITECTURE.md#ADR-001 ("Read a valid historical three-phase plan as a plan whose review inherits the recorded continue selection, including its runtime"; "do not rewrite historical records"); stories/00_story_review-execution-plan/tasks/01_pinned-plan.feature E5
- **Why:** E5 resumes a historical loop after the operator configured a review model and expects the resolved review to be the recorded Sol at medium. Reading the absence as "off" would leave no resolved review at all; reading it as "settings" gives the scenario its meaning while the pinned plan still wins every part of the choice.
- **Taken:** run 20261207T013212223Z-0000

## D3 · The task00 precedence outline, under the opt-in

- **Settles:** 222/00 task00 outline "Apply existing phase precedence"
- **Decision:** Its rows are read with code review turned on in settings (`codeReview: {}` for "only continue model and effort" and "only continue effort", the block's own parts for the other two).
- **Evidence:** stories/00_story_review-execution-plan/tasks/02_enable.feature E9; ARCHITECTURE.md#ADR-001 (opt-in paragraph)
- **Why:** E9 refuses a code-review effort when settings carry no `codeReview` block, so the "only continue effort + a code-review-qualified thinking flag" row can only mean a project whose code review is already on.
- **Taken:** run 20261207T013212223Z-0000

## D4 · Which runtime does code review run on?

- **Settles:** 222/00 task00 E3
- **Decision:** Its own `--runtime code-review=…`, else the owner of a `--model code-review=…` model, else `work.agents.codeReview.runtime`, else the owner of the configured review model, else continue's runtime. An unphased `--runtime` reaches refine, continue and verify only. A review on another runtime than continue inherits continue's effort (checked against its own runtime) and never continue's model.
- **Evidence:** ARCHITECTURE.md#ADR-001 ("A different review model can select a different runtime"; "Validate the effective combination against its own runtime"; "An unqualified `--model` or `--thinking` keeps its existing reach"); packages/execution/src/runtime-selection.mjs `refinementAdvisor` (an explicit runtime wins over the model's family)
- **Why:** The flag beats settings part by part, as for every phase; the advisor setting already ranks an explicit runtime over model inference; another runtime's model id cannot launch on this one.
- **Taken:** run 20261207T013212223Z-0000

## D5 · Does a review in an autonomous loop refuse `--autonomous`, carry it, or ignore it?

- **Settles:** 222/01 task00 outline "autonomous loop"
- **Decision:** The review drive accepts `--autonomous` and launches the review session without it, and no advisor attaches. Only repair still refuses the flag. The 213/04 test that pinned the review refusal is updated, because it is code, and the locked 222/01 row supersedes it.
- **Evidence:** stories/01_story_independent-review-drive/tasks/00_fresh-session.feature (outline row "autonomous loop | cold review with no advisor"); ARCHITECTURE.md#ADR-002 ("A review never edits"); packages/work-loop/src/commands/drive.mjs `nativeAdvisorFor` (already returns null for review); test/loop/loop-autonomous-flag.test.mjs
- **Why:** A loop that is autonomous must be able to review. A reviewer decides nothing, so it has no use for the autonomous decision rules, and an advisor would be a second voice inside a pass whose point is independence.
- **Taken:** run 20261207T040632426Z-0000

## D6 · Where does the reviewer's durable result go, and what happens to it?

- **Settles:** 222/01 task01 E4, E5 and the validation outline
- **Decision:** The drive names a run-scoped file, `.aof/review-results/<reviewRunId>.json`, in the launch block and in `$AOF_REVIEW_RESULT`. After the session it reads the file, deletes it, validates it against the pass identity (story, build run, change, review run), and records the verdict on the review run's `brief.reviewResult` through a new owner-side run writer, `recordReviewResult`. The run's outcome stays the session's process outcome, and a missing, malformed, mismatched or stale report is recorded as `status: incomplete` with no verdict.
- **Evidence:** ARCHITECTURE.md#ADR-002 ("returns a scoped, validated JSON report through a run-scoped handoff"; "persist the verdict with the run writer"); packages/execution/src/runs.mjs `recordRuntimeEvent` (the no-state-change writer shape); test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs (no new record key)
- **Why:** A file the drive owns survives a session that prints nothing parseable. Keeping the verdict in the brief adds no record key, so the frozen 17-key schema holds. Keeping the outcome the session's keeps every retry and settle rule unchanged.
- **Taken:** run 20261207T040632426Z-0000

## D7 · How is the change under review captured without a second content-key producer?

- **Settles:** 222/01 task00 E3
- **Decision:** The core binding composes `@aof/work/testing/record`'s `treeKey` into the drive as `snapshots.treeKey`. The review leaf diffs two snapshot trees with `git diff`, which does not produce a key. `loop.mjs`'s `readBuildBaseline` is left as it is.
- **Evidence:** test/arch/testing/acd-test-record-one-writer.test.mjs (FF-19004: one producer of the write-tree key, with loop.mjs baselined); packages/work/src/testing/record.mjs `treeKey`
- **Why:** A third producer would fail FF-19004. Routing through the one producer keeps the snapshot identical to the test record's, so an untracked new file is part of the change and a pre-existing change is excluded as part of the baseline.
- **Taken:** run 20261207T040632426Z-0000

## D8 · Which wins on a Codex review: the code-review choice or the QA role's defaults?

- **Settles:** 222/01 task00 outline "Claude build → Codex review"
- **Decision:** A review-phase part that the operator chose (flag or `work.agents.codeReview`) outranks the `aof-qa` role's model and effort. A part the plan only inherited (`inherit-continue`, `runtime-default`) does not, so the existing "native independent review applies QA role effort" behaviour holds when no review choice exists.
- **Evidence:** ARCHITECTURE.md#ADR-001 (the code-review choice is its own phase); packages/execution/src/codex-app-server.mjs (role overrides phase); packages/work-loop/test/runtime/phases.suite.mjs ("native independent review applies QA role effort")
- **Why:** The outline expects the selected Codex review model and effort to reach the turn, and a role default must not silently replace an explicit choice. Inherited parts must not override the role, or the 154/06 behaviour would regress.
- **Taken:** run 20261207T040632426Z-0000

## D9 · A review in a tree that cannot be snapshotted

- **Settles:** 222/01 task01 E4 ("leaves implementation and tests untouched")
- **Decision:** When there is no before or after snapshot (not a git repository, or no snapshot service), the pass is `incomplete` with the reason `review-tree-unverifiable`. Edits are judged outside `.aof/` and the work directory; a `.feature` file counts as an edit wherever it is.
- **Evidence:** ARCHITECTURE.md#ADR-002 ("A review never edits code, tests or contracts"); packages/work-loop/src/review-result.mjs `reviewWritableRoots`, `reviewModifiedPaths`
- **Why:** E4's promise cannot be made without proof that the tree is untouched. Reporting the pass as clean on an unproven tree would be the silent change the story forbids.
- **Taken:** run 20261207T040632426Z-0000

## D10 · Who threads `--review` through the loop?

- **Settles:** 222/01 scope (files:)
- **Decision:** This story provides the drive's review input (`--review <file>`, or `ctx.loopDrive.review`) and its verdict. Wiring the loop's child drive and the review/fix/rereview cycle to it is left to 222/02, which owns that loop behaviour.
- **Evidence:** SPEC.md (stories 01 and 02); stories/01_story_independent-review-drive/tasks/*.feature (no loop-cycle scenario)
- **Why:** None of 01's scenarios drive the loop cycle. Building the cycle here would pre-empt 02's contract.
- **Taken:** run 20261207T040632426Z-0000

## D11 · A bare review drive with no review choice

- **Settles:** 222/01 (backward compatibility of `aof work drive review`)
- **Decision:** With no `--model`/`--thinking` and no `work.agents.codeReview`, the drive resolves the three-phase plan as before, and the review runs on continue's choice. Codex reviews still work through the role defaults.
- **Evidence:** ARCHITECTURE.md#ADR-001 (code review is opt-in); packages/work-loop/test/runtime/phases.suite.mjs ("154/06 … review uses the native procedure" pins `record.execution` equal to the three-phase plan)
- **Why:** The opt-in is the milestone's rule (D1), and the existing native review tests pin the three-phase envelope.
- **Taken:** run 20261207T040632426Z-0000

## D12 · Where does the review leaf live?

- **Settles:** 222/01 (structure)
- **Decision:** It lives at `packages/work-loop/src/review-result.mjs`, as `files:` names. The directory budget for `packages/work-loop/src` rises 15 → 16, with the reason stated in its table. The drive imports the leaf lazily on a review's first pass, so `aof work find` and every other verb keep their module ceiling (FF-16004).
- **Evidence:** test/arch/testing/acd-source-directory-budget.test.mjs ("Raising this number is a decision that needs a stated reason in this table"); test/arch/command/acd-cli-entry-executes.test.mjs (FF-16004: "defer what this verb's path does not use")
- **Why:** The refine placed the file there. Folding it into `commands/drive.mjs` would have put report parsing and git diffing into the module that only spawns and settles a session, the reason 162 extracted `loop-session-stream.mjs`.
- **Taken:** run 20261207T040632426Z-0000
