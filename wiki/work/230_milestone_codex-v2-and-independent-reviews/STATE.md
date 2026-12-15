---
doc: state
updated: 2026-12-14
---
# 230 · Codex v2 launch checks and independent review of builds and decisions — State

## Progress

2026-12-15 — **230 accepted.** Gate 3 on `6e37af37` was red on FF-11902 and FF-12701. Both
were fixed at `0f2f9371` and passed with the golden work-stream suite, and the milestone was accepted on
a gate override that cites them. The first live use on another project raised F-48 and F-49, now in
story 237 (`237_story_autonomous-runs-settle-decision-reviews`).

2026-12-14 — **All eight stories accepted on clean security reviews.** The second round's
session stopped at 19:54Z. Its open 03 build was cancelled and its work integrated. The
third round repaired F-33, F-35, F-41 to F-44, and then F-45 to F-47 from the new reviews.
Each of 00, 02, 03, 04 and 05 now holds a clean security review of its current build, so
F-15 closed with no waiver. F-21 and F-34 stay in the backlog. Gate 3, the run the operator
approved on `20261214T194226012Z-0005`, runs on `6e37af37`.

2026-12-14 — **01 accepted with one follow-up.** The security lens returned no
blocker for 01. F-34 is in the backlog. The repairs to 00, 02, 04 and 05 have
passed their scoped checks and still require fresh security verdicts. Overlapping
story scopes mean 04 and 05 need refreshed build evidence. F-21 remains deferred.
The two recorded whole-tree attempts are spent. The operator approved `Run gate 3`
for `230 G3` after the repairs and reviews. The Codex answer is on run
`20261214T194226012Z-0005`.

2026-12-14 — **Security reviews returned 04 and 05 to build.** F-24 through F-27
passed the focused and named checks on 04. The 05 review reproduced F-26,
reopened F-18 and raised F-28 and F-29. The gate on `6e741f12` was stopped
for these repairs and has no passing verdict. F-21 remains deferred.

2026-12-14 — **The interactive v2 check passed.** The installed heartbeat hook exposed
F-23. Story 04 now accepts only the active run's canonical liveness events appended during
the review. Both the installed hook regression and the live Claude review passed. The
earlier gate on `640053aa` was stopped for this repair. The outstanding security reviews
remain mandatory.

2026-12-14 — **04 and 05 rebuilt and in review.** The five repair tasks are checked.
ADR-009 replaces the one-turn decision limit and ADR-010 preserves an answer only for a
unique, unchanged concern. F-16, F-17, F-19, F-20 and F-22 have implementation and test
evidence. F-18 and F-21 remain deferred. The seven AOF rebuild records are at `35e9cebe`.
F-15 requires actual security verdicts for those records. No waiver was used. The gate on
`6c98c8d6` was superseded when the fixtures changed. Story 07 passed its security step
and was accepted. The two live scheduling checks passed on the updated lens. [Verification](VERIFICATION.md) records the outstanding manual checks.

2026-12-14 — **Verification declined again; 230/06 accepted.** F-01 to F-14 are fixed, and a
618-file sweep passed 4,878 of 4,878 cases. [Eight new findings](VERIFICATION.md#findings):
- F-16, F-19 and F-20 return 230/04 to development, as tasks 09 to 11.
- F-20 first needs refine to supersede ADR-006's one-turn input bound.
- F-15 is the operator's. Seven stories cannot clear the plan's security-review step without a
  `--skip-step` or a new build capture.
- F-22 awaits the operator's decision on carry-forward.
- F-17, F-18 and F-21 are in the backlog story `decision-review-evidence-holds-its-ground`.

No whole-tree gate ran; it belongs to the repaired commit. Next: the operator settles F-15 and
F-22, refine supersedes ADR-006's bound, then `aof:build 230/04`.

2026-12-14 — **Build complete. All eight stories are in review.** The 13 repair tasks
cover F-01 through F-14, bringing the total to 41 checked task files.
`aof work next 230 --through-review --json` returned `done` with no held stories.
Build run `20261214T011739747Z-0003` closed successfully. Verification remains open.
Recheck the findings, whole-tree gate, independent security evidence and live
review exercises in `$aof-verify 230`. The cross-milestone example was still open.

2026-12-14 — 230/04 returned to review after the operator requested repairs.
Milestone run `20261214T011739747Z-0003` resumed the walk with 04.

2026-12-14 — **Build paused at 230/04.** Milestone run `20261214T000908585Z-0002`
returned 00 to review in `7d316113`. The test runner stopped the 04 fix chain.
See [the handoff](#feedback-for-retro). Stories 05 and 06 await their turn.

2026-12-13 — **Milestone verification declined.** [Fourteen findings](VERIFICATION.md#findings)
belong to 00, 04, 05 and 06. The original 28 task files stay ticked. Thirteen new bug tasks cover
the fourteen blockers. The status command returned those four stories to development.
Start at 230/00. The focused run passed 62 of 63 cases and all seven controls. All eight local plans
require security review and the story run histories show no passing security-review phase.
The [whole-tree gate](REGRESSION.md) reached its two-hour limit during retries. Resume
had no completion report to read. Run a fresh gate after the repairs.

2026-12-13 — [07](stories/07_story_delegate-within-a-story/STORY.md) reached review.
Stories 00–07 are in review with 28 task files ticked. The local 07 plan records completed intake judgement and requires security review.

2026-12-13 — Before 07 was added, stories 00–06 entered review. All 25 task files
are ticked. `aof work next 230 --through-review` returned `done` with no held work.
The milestone build run `20261213T173346999Z-0001` closed successfully.

The resumed build completed 03–06 in this checkout, one ready story at a time.
Structural, behavioural, craft and security checks found no remaining blockers in
inline self-review. No helpers or live assistant reviewers took part. Each story passed
its selected tests, validation and doctor. The final story passed 25 named suites
and 29 package tests. The earlier workspace test timeouts cleared on rerun.
The loop's public output projection moved to the engine to keep the shell under its
existing size limit. The wider loop split remains tracked in debt item 92.

2026-12-12 — Decide and breakdown complete. [Seven stories](SPEC.md#stories) await review.
Each has declared context, write ownership and dependencies. None has a task contract yet.
230 is blocked on [229](../229_milestone_work-execute-front-door/SPEC.md). Check the delivered
plan format, `build` name and lifecycle commands before writing the affected contracts.

## Notes & decisions in flight

- 2026-12-14 — After the second decline the operator chose current builds and
  security reviews without waivers. ADR-009 replaces the inline limit and
  addresses reviewer identity, trust and F-17's public minting path. ADR-010
  keeps answers to unambiguously unchanged concerns. The 222/02 live witness
  lesson informs the separation of fixture evidence from live results.

- 2026-12-14 — The 04 handoff is resolved. The operator requested that the
  failing cases be investigated and repaired. A shared marker at bundle load
  fixed the divergence between the install planner and manifest renderer.
  The remaining failures were addressed in 06. Each resumed wave had one
  eligible story and no held work. The owner handled 05 inline because the
  service name and its consumers had to change together. Two standard helpers
  handled the independent sibling attribution and autonomous fixtures in 06.
  The owner integrated both, fixed the UI build check and checkpoint flags,
  reviewed the three golden lanes and ran the suites.
- 2026-12-14 — The 00:16 UTC graph links the drive binding to application
  assembly and runtime fixtures. The recovery call loads its coordinator
  dynamically. The three changed test files in 06 each have a suite index as
  their direct importer. The graph predates the repairs. CLI fixtures also
  exercised the dynamically assembled commands.

- 2026-12-14 — AOF selected one story per wave, first 00 and then 04, with no
  held members. Each had one build owner and a concurrency limit of three.
  On 00 a standard helper tested the review evidence boundary and a light helper
  tested graded and ungraded captures. The owner deferred reader imports.
  On 04 a standard helper worked on the workflow marker, a light helper tested
  the drive phase list and a read-only helper traced worker dependencies.
  The owner implemented the launch and document lookup, integrated the changes
  and ran the checks. The helpers did not provide independent review.
- 2026-12-14 — The local graph built at 00:16 UTC predates these changes.
  It showed 13 incoming edges for plan-store and eight for item-status.
  The drive binding reaches the decision driver dynamically. The worker walker
  measured three additions since `8a6b2297`, the retry binding, its command and
  the mesh gate. The worker test names each and checks the exact count of 205.
  The separate session driver remains at 50. The shared bundle loader has 84
  incoming edges, including the drive and loop bindings.

- 2026-12-13 — 230/07 build `20261213T202109082Z-0002` used `aof-helper-standard`
  for the independent prompt-version tests while the owner changed v2 guidance.
  The owner integrated and ran the checks. AOF refreshed six managed files.
  Added their read declarations plus the generated journal to the story contract.
  The manifest stayed unchanged. Build recall `23814422-4d57-4ee8-a7e8-6f4d4b35aafd`
  informed the stale-wording check and the dry runs around the update.

- 2026-12-13 — The first 07 run wrote a run record before the local database refused
  the status update. Closed that attempt as failed and restarted through AOF. Decision
  review was off at the 07 checkpoint. The v2 guide change retains the current helper
  permissions and handles no new personal data.

- 2026-12-13 — 230/03 attempt 2 resumed build `20261213T155432914Z-0001`, reclaimed
  as `runtime_offline` after the test handoff below. Delivery recall returned the
  completed refinement and the failed build, with no separate findings. The milestone
  build resumes from the original baseline and checks the run-store pins and Git audit
  in a new named test run.
- 2026-12-13 — 230/03 resumed successfully. The 19-suite run and the additional
  assessment suite passed after checking the capture change and unchanged Git call.
  The missing transcript fixture now completes. Validation and doctor passed and
  inline self-review found no blockers. The earlier test handoff is resolved.

- 2026-12-11 — Review decisions independently against the objective, including the
  combined effect of earlier choices. The operator can configure the reviewer and model.
- 2026-12-11 — The operator placed this work after 229 so it uses the new command names
  and adds `decision-review` to the plan vocabulary.
- 2026-12-11 — Expanded 230 after assessing 227. Direct review returned a clean report
  without the recorded build ID. Codex rejected an alias that rendering had already dropped,
  and three phases passed preflight without the shared contract. The guide also needs to distinguish
  installed helper pins from observed launcher support. Milestones 222 and 227 remain closed.
- 2026-12-11 — Assessment found that 229's reassessment at refine close comes after contract
  authoring. Schedule decision review at the earlier pause. The existing answer command targets
  the latest question on a ref, so queue findings and present one at a time. The library example
  teaches the lens. An unfamiliar case and a sound comparison test whether the lesson transfers.

## Refinement on 2026-12-12

- ADR-001 resolves build recovery with a capture per run and a separate integrity check.
- ADR-003 distinguishes the reviewable decisions from operational entries and operator answers.
- ADR-007 defines a review-only recovery command, a scoped skip and the existing question route.
  Test the exact printed commands from a new process when the feature lands.
- Security applies. Model reports, repository text, decision identity and operator authority
  cross trust boundaries. [Threat model](SECURITY.md)
- Compliance does not apply. No personal data field, regulated dataset or tenant transfer is
  introduced. The live checks use synthetic records and exclude chat transcripts.
- No new UI surface. Existing CLI and question channels carry the interaction.
- [Research](RESEARCH.md) records the evidence gaps and the limits of a simulated review.
- The diagram generator was unavailable (`diagram-generator-missing`). ADR-004 retains the brief.
- The first run-start wrote the run before the local database rejected a write. Confirmed the
  running record and applied the missing status transition with the status verb. No second mint.
- Both memory queries returned lexical results. The root graph built locally. Remote sharing
  was unavailable. The [boundary rationale](ARCHITECTURE.md#story-boundaries) uses the fresh graph.

## Feedback (for retro)

- 2026-12-14 — The 05 repair run on `208e549` reported one pre-existing failure,
  `130/01 stop-request/02 a real interval never holds a finished process open — a child that starts a source with the real process and the default pollMs exits on its own`
  in `test/loop/loop-diag.test.mjs`. It failed on the base too. The first
  `aof test --failed` replay on `20361cf` exited zero without an implementation change.

- 2026-12-14 — **230/04 build blocked** on `test-fix-stopped` during
  `20261214T002124452Z-0002`. The 41-suite named run had 15 failures.
  The 92-suite fix round reported six failures and stopped on new failing
  suites at run two. A new named run requires an operator handoff.
  No review ran and tasks 04–08 remain unchecked.
  - 230/04 F-02 and 230/06 E10, 192/00 new project defaults and FF-12405
    leg 9 show the marker is present in the manifest render but missing from
    installed workflows. The first attempt also changed ordinary project assets.
    An isolated comparison of placing the stamp on bundle references in
    `loadBundle` matched the install plan and manifest for prompt versions 1
    and 2. Apply that correction at the shared input, regenerate the manifest
    and managed files, and check actual installs on both runtimes after handoff.
  - The additional failures were project-init 204/03 task01 E4 and E5
    (F-03) and the completed 229 milestone fixture in 229/07 task00 E3
    (F-05). Both repairs are assigned to 230/06.
  - AOF labelled this case pre-existing on the story base (F-04, 230/06).
    `arch/71 FF-7106: every OPEN story declaring a bundle member also declares the manifest and every git-tracked render of that member`
    in `test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs`.

2026-12-13 — 230/07 ran 56 suites. The initial test record lacked a baseline because
the story was uncommitted. After committing its contract, a fresh rerun of the six
failing suites reproduced every failure on `5a6c3eb8`. The 50 other suites passed.
Keep the wider regression result open. These 33 cases reproduced before 07.
Verification traced 32 to changes within 230 and one to the earlier closure of 229.
See [F-02 through F-05](VERIFICATION.md#findings) for the attribution.

```text
arch/71 FF-7106: every OPEN story declaring a bundle member also declares the manifest and every git-tracked render of that member (test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs)
arch/ADR-005: every rendered bundle member is recognised as aof-managed by the detection contract (test/arch/bundle/acd-generated-stamp.test.mjs)
arch/ADR-005: resources carry the frontmatter-key form; templates carry the comment-marker form (test/arch/bundle/acd-generated-stamp.test.mjs)
arch/ADR-005: exactly one stamp form per file (resources never carry the comment marker; templates never the frontmatter key) (test/arch/bundle/acd-generated-stamp.test.mjs)
204/03 task01 E4 — after work init, init keeps every line of work-init/claude's .aof/.gitignore in order, then /work/ (test/golden/project-init.test.mjs)
204/03 task01 E5 — after work init, the lock's work section equals work-init/claude's, and init adds only its own top-level keys (test/golden/project-init.test.mjs)
203/01 task00 E1 — default, on three runtimes, is held whole: it passes, names no base, runs one init step, and stores every file it wrote (test/golden/work-init.test.mjs)
203/01 task00 E2 — claude alone is held as a delta over default, whose removed.golden lists only paths under .agents/, .codex/, .opencode/ (test/golden/work-init.test.mjs)
203/01 task00 E3 — codex alone is held as a delta over default, whose removed.golden lists only paths under .claude/, .opencode/ (test/golden/work-init.test.mjs)
203/01 task00 E3 — opencode alone is held as a delta over default, whose removed.golden lists only paths under .agents/, .claude/, .codex/ (test/golden/work-init.test.mjs)
203/01 task00 E4 — every step's envelope is held: default's steps.golden holds init's summary, runtimes and actions, and every path in it is relative to <project> (test/golden/work-init.test.mjs)
203/01 task01 E5 — all-practices starts with its config, passes, names base default, and runs one init on three runtimes (test/golden/work-init.test.mjs)
203/01 task01 E6 — notion starts with its config, passes, names base default, and runs one init on three runtimes (test/golden/work-init.test.mjs)
203/01 task01 E7 — hyperagent starts with its config, passes, names base default, and runs one init on three runtimes (test/golden/work-init.test.mjs)
203/01 task02 — the customised project renders to its baseline, from base default with one init on three runtimes (test/golden/work-init.test.mjs)
203/02 task00 E1 — update after init leaves work-init/default's tree as its baseline, and skips every planned file (test/golden/work-update.test.mjs)
203/02 task00 E2 — update after init leaves work-init/claude's tree as its baseline, and skips every planned file (test/golden/work-update.test.mjs)
203/02 task00 E2 — update after init leaves work-init/codex's tree as its baseline, and skips every planned file (test/golden/work-update.test.mjs)
203/02 task00 E2 — update after init leaves work-init/opencode's tree as its baseline, and skips every planned file (test/golden/work-update.test.mjs)
203/02 task00 E2 — update after init leaves work-init/all-practices's tree as its baseline, and skips every planned file (test/golden/work-update.test.mjs)
203/02 task00 E2 — update after init leaves work-init/notion's tree as its baseline, and skips every planned file (test/golden/work-update.test.mjs)
203/02 task00 E2 — update after init leaves work-init/hyperagent's tree as its baseline, and skips every planned file (test/golden/work-update.test.mjs)
203/02 task00 E2 — update after init leaves work-init/customised's tree as its baseline, and skips every planned file (test/golden/work-update.test.mjs)
203/02 task00 E3 — the rewritten lock compares equal to work-init/default's, because only its instants moved (test/golden/work-update.test.mjs)
203/02 task01 — customised-update names base work-init/customised, starts from it rebuilt, runs one update, and renders to its baseline (test/golden/work-update.test.mjs)
203/02 task01 E4 — an aof file the user edited is kept, and reported as drift (test/golden/work-update.test.mjs)
203/02 task02 — a committed baseline rebuilds into a tree update accepts as current: no placeholder remains, every lock hash is real, every planned file is skipped (test/golden/work-update.test.mjs)
203/02 task02 E7 — the older-release mutation "older" draws exactly "update" for .claude/commands/aof/refine.md (test/golden/work-update.test.mjs)
203/02 task02 E8 — the older-release mutation "retired" draws exactly "delete" for .claude/commands/aof/retired.md (test/golden/work-update.test.mjs)
203/02 task02 E9 — the older-release mutation "absent" draws exactly "create" for .claude/agents/aof-qa.md (test/golden/work-update.test.mjs)
203/02 task02 E10 — all three together update to exactly 1 created, 1 updated, 1 deleted, and end on work-init/default (test/golden/work-update.test.mjs)
222/02 task03 E11 · Update an existing project — the first update installs the review handoff, the second is idempotent, the operator's model choices are kept (test/golden/work-update.test.mjs)
229/07 task00 E3 · aof work loop 229 --autonomous --dry-run accepts the flag, and the probe says decisions are settled from evidence (test/loop/plan/autonomous-is-gone.test.mjs)
```

- 2026-12-13 — **230/03 build blocked** on `test-fix-stopped` in run
  `20261213T155432914Z-0001`. AOF stopped on “new suite failing” at test run 2.
  The first run reported 10 failures. The interrupted rerun reported three before
  completing its suite list, so the remaining cases have no verdict.
  - FF-5307 in `test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs`
    and 130/02 task03 in `test/loop/loop-command-stops.test.mjs` expect the
    `packages/execution/src/runs.mjs` hash from before 230/00 (`d7190cc4`).
    Check the changes to the store against both controls before renewing the pins.
  - The workspace boundary check in `test/bundle/core-workspace.test.mjs` reports
    a stale audit entry and an unrecognised Git call in the loop shell. The call
    moved from line 162 to 163 with the new import. Review its runtime audit entry.
  - The shard stalled on the missing synthetic transcript for `session-dead` in
    131/03 task06. Stopped that shard and added the baseline to the fixture.
    The case passed in isolation. The eight focused 230/03 cases also passed.
  - Operator handoff required before a new named test run. No review ran.
    230/04 depends on 230/03 and its build has not started.

## Verification

2026-12-14 — 230/05 task 04 passed in eight suites (`071fadd5`). The service
now uses `askRequests` and the persisted field remains `asks`. Concurrent
requests and replay stored one question per finding. Injecting a second writer
in memory made the unchanged ownership check fail on the coordinator.

2026-12-14 — 230/06 tasks 04–07 passed in 21 suites (`79f15119`). The golden
runner reproduced all eight work-init, two work-update and five project-init
trees. The only added workflow files in the default tree were the Claude and
Codex decision references. Both matched the installed files byte for byte.
Sibling checks reject missing tracked outputs on both prompt versions.
Both autonomous dry runs reached the policy message in disposable projects.
229 remains done. The UI compiled and mounted with hoisted tools. Simulated
missing executable and compile failures both failed the smoke test. All four
combinations of scope and autonomy restored the requested flags.

Validation returned no findings for 05 or 06 and doctor reported zero errors
and three warnings each. Structural, behavioural, craft and security inline
self-review found no blockers. These targeted runs leave the whole-tree
regression verdict and independent security sign-off to verification.

2026-12-14 — 230/04 tasks 04–08 passed in 12 named suites after the handoff.
Run `20261214T011750233Z-0003` put the marker on shared bundle inputs, leaving
project workflows alone. All four installed hashes matched the lock and the
second update proposed zero changes. The manifest, install and launch checks
passed. Validation was clean and doctor returned three warnings and no errors.
Structural, behavioural, craft and security inline self-review found no blockers.
The independent live replay remains open. F-03, F-04 and F-05 remain with 06.

2026-12-14 — 230/00 tasks 03–05 passed in 19 suites and 12 native status
gate checks. CLI lookup measured 773 modules at the existing ceiling.
Validation returned no findings and doctor reported three warnings and no errors.
Structural, behavioural, craft and security inline self-review found no blockers.
230/04 focused probes passed all four Codex choice combinations and refused an
unsupported model before session start. The owner objective and worker reach
checks passed. The wider test stop prevents a story verdict.

2026-12-13 — 230/07 inline self-review, round 1. Structural, behavioural, craft and
security checks found zero blockers. The graph links the changed suite to the core
test index, renderer and mode resolver. Markdown lay outside the graph. All three
rendered paths rejected an in-memory copy of the old prohibition. The second update
dry run reported zero changes and all six managed hashes matched. The ratchet left
the changed assertion list unclassified. Inspection confirmed that the revised
checks retain loop ownership and disjoint writes under ADR-008. Validation passed
and doctor returned zero errors. No independent reviewer ran.

2026-12-12 — **Inline self-review** covered the seven story boundaries, ADR references,
dependencies and control ownership. The [verification register](VERIFICATION.md) records
the checks each story owes. FF-23003 and FF-23007 share a test file still to be created.

- [ ] `@executable` suite green
- [x] Fitness functions green
- [ ] `@manual` signed off

All seven controls rejected their negative examples and passed against the unchanged
implementation. [Verification](VERIFICATION.md) records the mutations and failures.
The 07 comparison passed in both modes. The Codex catalogue and the two unfamiliar
designs passed. Live checks still open include Claude sessions, the scheduling exercise
and the complete cross-runtime revision cycle. See [verification evidence](VERIFICATION.md#verification-evidence).
