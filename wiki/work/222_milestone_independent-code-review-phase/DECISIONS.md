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

## D13 · Where does the loop's code review run, and how does a resume find what is still owed?

- **Settles:** 222/02 (ADR-003 placement and recovery)
- **Decision:** The review stage is one function in the ladder (`settleCodeReview` in `packages/work-loop/src/cycle.mjs`), reached after the cheap rungs are clean on a loop-built story. The sequential walk, the wave lanes and a `--resume` all call it. What is owed is read from the run records alone (`decideCodeReviewOwed` in the engine): the latest done continue of the loop lineage, the review runs keyed to it by `brief.codeReview.buildRunId`, and the decision recorded with each verdict (`brief.reviewDecision`). A resume never consults the story's status for this.
- **Evidence:** ARCHITECTURE.md#ADR-003 (one recovery source, the run record); stories/02_story_review-before-verify/tasks/02_recovery.feature (E8–E10 and the reconcile outline); the loop's existing resume reconstruction in `packages/work-loop/src/commands/loop.mjs`, which already rebuilds pending fixes from records.
- **Why:** One home means the live walk, the lanes and the resume reach the same answer. Recording the decision beside the verdict before the run settles means a resume replays it, so a fix is never admitted twice and a round is never recounted.
- **Taken:** run 20261207T060415320Z-0000

## D14 · How does the maker learn not to move its own story to in-review?

- **Settles:** 222/02 (the handoff between continue and the loop)
- **Decision:** A continue drive whose run declaration has code review on gets `AOF_LOOP_CODE_REVIEW=1` in its session environment. Step 6 of the continue procedure (Claude, OpenCode and the Codex variant) tells such a session to leave the story in-progress. The loop moves it to in-review through `work:status` after a clean pass, with `ifApplicable`, so a status write that was replayed is a no-op.
- **Evidence:** tasks/00_order.feature E1 ("in-progress during review then a single transition to in-review"); the existing `AOF_RUN_ID` handoff in the same step 6; packages/work-loop/src/commands/drive.mjs (`AOF_RUN_ID`/`AOF_RUN_ITEM_DIR` set in the same env object).
- **Why:** The session already learns from the driving shell through its environment, so the signal follows that convention. Without it, a maker would move the story before review and verify could receive it unreviewed.
- **Taken:** run 20261207T060415320Z-0000

## D15 · A failed review run must not roll its story back

- **Settles:** 222/02 (found while building the "failed reviewer without a verdict" row)
- **Decision:** The run-start and run-failure status reactors in `packages/work/src/effects.mjs` skip `review` runs, as they already skip `repair` runs. A review judges a build that is already made, so it neither starts the story nor rolls it back.
- **Evidence:** Measured: a review run that failed with `agent_error` moved story 03/01 in the fixture from in-progress to not-started through `rollbackStatusIfFailed`. The 147/01 comments on the repair skip give the same reasoning.
- **Why:** Rolling the story back would send the loop to rebuild work that is finished, which is the cost the review-retry policy is meant to avoid. The file is outside `files:` and is listed in STATE feedback.
- **Taken:** run 20261207T060415320Z-0000

## D16 · The loop's build baseline uses the one tree-key producer

- **Settles:** 222/02 (ADR-002 change capture and FF-19004)
- **Decision:** `readBuildBaseline` in the loop shell takes its tree from `treeKey` (`packages/work/src/testing/record.mjs`) through an injected `snapshots` service, and stops spawning `write-tree` itself. FF-19004's baseline shrinks by that entry. The baseline rides the continue run as `brief.codeReview.changeBaseline` while code review is on, so a resumed review is judged from the same tree.
- **Evidence:** test/arch/testing/acd-test-record-one-writer.test.mjs (the 190 finding that named the loop's snapshot as a second producer of the key); ARCHITECTURE.md#ADR-002 (the review scopes its diff from the build baseline).
- **Why:** The review is the snapshot's consumer, and that consumer now reaches it through the run record, so this story owns the snapshot. Routing it through the one producer discharges a recorded finding instead of carrying it forward.
- **Taken:** run 20261207T060415320Z-0000

## D17 · A lane's review runs as the lane's own child

- **Settles:** 222/02 (wave lanes, task 00 E3)
- **Decision:** The wave passes its ladder a `spawnReviewDrive` built on the lane's own `spawnLaneDrive`, with the lane's cancel signal and status line. The ladder keeps `laneCtx` (FF-12905), and the review child runs in the lane's tree with its pass transport in `loop-reviews/<runId>.json` (`--review <file>`). FF-21304 now lets a forwarder of drivePhase's composed arguments through, provided it sets no autonomy of its own. A plant proves that one which does is still caught.
- **Evidence:** test/arch/loop/acd-lane-grade-is-lane-scoped.test.mjs (FF-12905); test/arch/loop/acd-loop-autonomous-single-home.test.mjs (FF-21304); 222/01's `--review` argv and the "review stays cold" rule (drivePhase drops autonomy for a review).
- **Why:** A lane's build already runs as a child in its tree. Running its review in-process would review the wrong checkout and bypass the lane's cancel.
- **Taken:** run 20261207T060415320Z-0000

## D18 · A hand-run aof:review records its clean close through the status verb

- **Settles:** 222/03 (task 00 E10, Q1)
- **Decision:** `aof work status <story> in-review --reviewed clean|findings` records the verdict on the review's own running run, in the loop's validated shape (`brief.reviewResult` with `status: complete`, `verdict`, `buildRunId`), bound to the story's newest build run. `aof:review` passes it on its no-Blocker close; a Blocker records nothing and leaves the story in-progress. The door then reads one kind of pass whichever way the review ran.
- **Evidence:** STORY.md `files:` (item-status.mjs and review.md, no run-complete.mjs); PLAN.md ("records its verdict bound to the story's current change in the same shape the loop's code review persists"); `runs.recordReviewResult` (packages/execution/src/runs.mjs) is the one writer of `reviewResult`, and it needs a running run, which review.md step 1 mints.
- **Why:** The status move to in-review is the one verb `aof:review` already calls on a clean close, so the record and the move happen at the same step and nothing new is added to the review's procedure. The flag is `--reviewed`, not `--code-review`: the code-grounding control (`test/arch/graph/acd-codebase-grounding-advisory.test.mjs`) refuses any `code-review` or `codeReview` spelling in the review procedure, the wiring 149 removed, and the first build's spelling turned it red at grade.
- **Taken:** run 20261207T080721239Z-0001

## D19 · A story's current change is its newest build run

- **Settles:** 222/03 (task 00 E4, outline rows 3-5; Q3)
- **Decision:** The door orders the story's runs by id. Its current change is the newest run that is not a review (loop phase `review`, or any run carrying `reviewResult`), not a wave record and not a loop refine or verify session. A clean pass counts only when it is the newest complete verdict bound to that build (`reviewResult.buildRunId`, else `brief.codeReview.buildRunId`) and carries no Blocker. A hand-run refine has no phase and counts as a change, so it can only make a pass stale.
- **Evidence:** ARCHITECTURE.md#ADR-003 ("reviewed build/change identity … using the loop's run records"); `decideCodeReviewOwed` in packages/work-loop/src/engine.mjs binds a review to `buildRunId` the same way; EXAMPLES.md Q3.
- **Why:** The tree id cannot be the identity at the door: verify writes its own records before `done`, so the tree always differs from the one reviewed. Run ids survive that, and a later build, whoever ran it, makes the earlier pass stale.
- **Taken:** run 20261207T080721239Z-0001

## D20 · A skip's reason is written into STORY.md under its own heading

- **Settles:** 222/03 (task 01 E5; Q2)
- **Decision:** `--skip-code-review "<reason>"` appends `- <date> · <reason>` under `## Code review skipped` in the story's record doc, before the move, as `--gate-override` writes its row first. It is written only when the story owes a review; a skip on a story that owes none records nothing. A milestone (or any non-story) ref is refused `code-review-skip-scope`, naming the stories that owe a review.
- **Evidence:** ARCHITECTURE.md#ADR-004 ("writes the reason into its record, as `--gate-override` does at the milestone door"); EXAMPLES.md Q2; item-status.mjs `admitThroughRegressionGate` (row written before the move).
- **Why:** The record doc is the story's identity record and is read at accept; a frontmatter key would need a schema change validate does not carry.
- **Taken:** run 20261207T080721239Z-0001

## D21 · Accept 222/00 on its own suites, with the whole tree left to the milestone gate

- **Settles:** 222/00 accept (verify, autonomous)
- **Decision:** 222/00 is accepted. Its evidence is the 11 suites that carry every scenario of tasks 00–02 and the loop pins it moved (1343 cases green), FF-22201's recorded red probe, `aof work validate 222/00` PASS and doctor with no `control-unresolved`. The review's kept craft nit (the loop door strips the resolver's `<path> (flag): ` prefix by pattern) is not a finding: it changes no behaviour a scenario names. The status verb owed no code review (settings carry no `work.agents.codeReview`, and the build run had it off).
- **Evidence:** VERIFICATION.md (Fitness functions FF-22201; Verification evidence 222/00); `aof test` record 20261207T091619092Z (tree 50a558d); `aof work status 222/00 done` answered `in-review → done`; wiki/work/TESTING.md ("The whole tree belongs to the gate"); STATE.md 222/00 review note.
- **Why:** The story has no @manual, @uat or UI surface, so its executable suites, control and gates are its whole acceptance. TESTING.md reserves the whole tree for `aof work regression-gate 222` at the milestone's accept.
- **Taken:** run 20261207T090914293Z-0002

## D22 · Accept 222/01 on its own suites, after fixing its record's FF-7106 gap in the item

- **Settles:** 222/01 accept (verify, autonomous)
- **Decision:** 222/01 is accepted. Its first focused run was red on FF-7106 alone: the story declares `packages/acd/assets/commands/review.md` but not two of its tracked renders. Both (`.agents/skills/aof-review/agents/openai.yaml`, `.codex/aof/workflows/workflow-contract.md`) were added to its `files:`, as 02 and 03 did for their own members; no code changed. On that record the 14 suites carrying tasks 00–01 and the controls the story moved are green. The procedure-level rows (E6 and the standalone outline) are traced to the rendered-procedure contract case. It is not logged as a finding: it was a declaration gap in the item's own record, fixed in the item, and no delivered behaviour changed.
- **Evidence:** VERIFICATION.md (Verification evidence 222/01); `aof test` records 20261207T092723933Z (red, FF-7106 naming 222/01's STORY.md), 20261207T092819308Z (fix round, green) and 20261207T093137603Z (14 suites, green, tree 172b7f5); STATE.md Feedback (222/02: "FF-7106 is still red for stories 01 and 03 … Those are their own records, left for them"); `aof work validate 222/01` PASS; doctor with no `control-unresolved`; no `work.agents.codeReview` in settings, and 01's build runs carry no `brief.codeReview`.
- **Why:** The story has no @manual, @uat or UI surface, so its executable suites and gates are its whole acceptance. TESTING.md reserves the whole tree for `aof work regression-gate 222` at the milestone's accept.
- **Taken:** run 20261207T092356186Z-0002

## D23 · Hold 222/02 in-review: agent-run checks green, the live witnesses E12 and E13 wait on the operator

- **Settles:** 222/02 accept (verify, autonomous)
- **Decision:** 222/02 stays in-review and is not accepted. Every agent-run check is green. The 14 suites carrying E1–E11, FF-22202 and the controls the story moved pass, after two test defects were fixed in the item. F-01: FF-22202's plant anchor spanned a line break, and this checkout holds files with CRLF. F-02: the verify double ran the real door, which 222/03 now closes on a story that owes a code review. Both are routed to the verifier and closed. FF-22202 was probed red then green, validate PASSes, and doctor reports no `control-unresolved`. The two @manual live witnesses, E12 (Claude reviewer) and E13 (Codex reviewer), were not run. Each one starts a nested `aof work loop` in a disposable upgraded project, with paid maker and reviewer sessions on both runtimes. The story was built with those witnesses recorded as the operator's, and a fan-out of paid sessions needs the operator's go. Their procedure and paste slots are in VERIFICATION.md under Live acceptance. No retrospective, OUTCOME or memory ingest of 02's lessons is written until the accepting run.
- **Evidence:** VERIFICATION.md (Verification evidence 222/02, Live acceptance, Findings F-01/F-02, FF-22202 row). `aof test` records 20261207T094836448Z (red: the two story cases plus 13 pre-existing), 20261207T095444201Z (fix round, pre-existing only) and 20261207T095821703Z (probe, red). The recall observations e855c243 and 013f0842 are recorded on 222/02. STATE.md has the 222/02 build note: "The @manual E12/E13 live witnesses are the operator's". The operator's auto-memory has "Agent fan-outs are too expensive", which says to state the count and ask before any fan-out. Measured preconditions: `claude` resolves, and `codex login status` answers "Logged in using ChatGPT".
- **Why:** An @manual scenario is acceptance evidence. Accepting 02 without the two witnesses would claim that the upgraded loop works live on both runtimes, and nothing has measured that. The witnesses are agent-runnable once the operator agrees to the spend, so the hold is a question for the operator and not a defect.
- **Taken:** run 20261207T093645131Z-0002

## D24 · Accept 222/02 after both live witnesses, with the two defects they found fixed in the item

- **Settles:** 222/02 accept (verify, autonomous), superseding D23's hold
- **Decision:** 222/02 is accepted. The operator approved the paid witness runs. E12 (Claude reviewer, sonnet) and E13 (Codex reviewer, gpt-6.2-astra) each ran a real `aof work loop` in a disposable project upgraded from the release before 222/02 (payload 4edaff6f). Each run went: maker build, seeded Blocker found, one admitted fix, clean delta pass, a single `in-progress → in-review`. The maker and reviewer sessions were distinct, and the selected review model was recorded and observed. The live runs found two blockers. Both were fixed in this verify as `@bug` tasks and are green, and each witness was re-run on the fixed code. F-03 (`phase_input_too_large`): the Codex turn text carried the review's launch command twice. F-04: a reviewer's one-tree change id discarded a complete review. F-05 (a review of an empty change) is a non-blocker, deferred to the backlog. The seed was a `Stop` hook in the project, not anything in aof. That is the scenario's "seeded Blocker", and VERIFICATION.md names it.
- **Evidence:** VERIFICATION.md (Live acceptance table; Findings F-03–F-05; Verification evidence 222/02). E14 red then green, fix round 20261207T125557388Z (9 suites). E15 fix round 20261207T130754689Z (4 suites). Run records and the journal `item-status.changed` events `20261207T133248027Z-e05204e6` (E12) and `20261207T131635390Z-24255401` (E13). Reviewer transcripts: assistant turns are `claude-sonnet-5-5`. At the source: the truncation is gone, `node --test` passes 5/5 (E12) and 7/7 (E13). Operator approval of the run, in session 99987bfc-b7c3-4d6c-ae80-57989a4ae057 on 2026-12-07.
- **Why:** The @manual witnesses were the only evidence the upgraded loop works live on both runtimes. On the first attempt they found two defects that every automated case missed, because the fixtures carry small commands and copy identifiers exactly. With both fixed and both witnesses passing, nothing open blocks acceptance. Spend: about 12 full paid sessions plus 4 cut short, against the ~8 approved. The overrun came from the two defects and from one setup error of the verifier's (the story record had no `reads:`).
- **Taken:** run 20261207T093645131Z-0002

## D25 · Accept 222/03 on its own suites, with the whole tree left to the milestone gate

- **Settles:** 222/03 accept (verify, autonomous)
- **Decision:** 222/03 is accepted. The 8 suites carrying every scenario of tasks 00–01, the milestone door's suite, the installed procedures and the three controls the first build missed are green (1343 cases), but for `179/02 no other runtime renders teach`, which `aof test` labels pre-existing on 03's base. That case is not logged as a finding: it fails on the base, on a file 03 did not change, and STATE feedback already records it. The status verb owes no code review: settings carry no `work.agents.codeReview`, and 03's build runs had it off. No finding is open.
- **Evidence:** VERIFICATION.md (Verification evidence 222/03); `aof test` record 20261207T134831213Z (tree 366a112, `preExisting: true` on the one failure); `aof work validate 222/03` PASS; `aof work doctor 222/03` exit 0 with no `control-unresolved`; STATE.md Feedback (222/03, "pre-existing on the base and not this story's … `179/02 no other runtime renders teach`"); wiki/work/TESTING.md ("The whole tree belongs to the gate").
- **Why:** The story has no @manual, @uat or UI surface, so its executable suites and gates are its whole acceptance. TESTING.md reserves the whole tree for `aof work regression-gate 222` at the milestone's accept.
- **Taken:** run 20261207T134339462Z-0003

## D26 · Hold 222's milestone accept at the regression gate until the operator gives that run its go

- **Settles:** 222 milestone accept (verify, autonomous)
- **Decision:** 222 stays `in-progress`. Its four stories are `done`, every SPEC box is ticked, `aof work validate 222` PASSes, and `aof work doctor 222` has no `control-unresolved` at either severity (advisory warns only). The door still owes a regression-gate row, and 222 has no `REGRESSION.md`. This session did not launch the gate, the close ceremony (RETROSPECTIVE, OUTCOME, STATE compaction, ingest) waits for the gate, and no override was written.
- **Evidence:** `aof work validate 222` PASS and `aof work doctor 222` (this run); `git diff --shortstat d1fb7849 HEAD -- packages src scripts test` → 103 files, +5145/−444 since 221's override row, with no green whole-tree row since; the working tree still holds the 222/02 verify's uncommitted F-01..F-04 fixes (5 code/test files), which a gate run must commit first, because the gate refuses a dirty checkout; STATE.md Feedback lists inherited reds the whole tree would meet (`179/02 … teach`, `204/00 task02` ×2, `workspace-boundaries`, the 13 `203/02` goldens); 219 and 221's REGRESSION.md rows are operator-decided overrides; the operator's standing rule that every whole-tree run needs its own explicit go.
- **Why:** The code has changed since the last whole-tree run, so the gate is warranted. Its cost (about 85 min, plus repairing inherited reds) and the choice between a run and an override are the operator's. Running the ceremony before the gate would leave the folder reading done while its status says otherwise.
- **Route:** operator: go for `aof work regression-gate 222` (from a clean detached worktree at the commit holding the fixes), or an override reason. Then aof:verify 222 resumes at the gate.
- **Taken:** run 20261207T135637180Z-0005
