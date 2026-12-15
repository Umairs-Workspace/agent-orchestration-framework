---
doc: verification
updated: 2026-12-14
---
# 230 · Codex v2 launch checks and independent review of builds and decisions — Verification

## Fitness functions

On 2026-12-13 each registered control ran against one in-memory mutation in an isolated
Node process. Each failed its intended assertion. A fresh process then ran all seven controls
against the unchanged sources. The decision session check used scripted runtimes.
The live checks below record which behaviours were observed outside the scripted tests.

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23001 | `test/arch/testing/acd-test-record-one-writer.test.mjs` | passed (230/00) | Replaced the capture call to `treeKey` with `otherKey`. The assertion requiring `await treeKey(` failed. |
| FF-23002 | `test/arch/bundle/acd-bundle-membership.test.mjs` | passed (230/01) | Substituted a local model policy in the bundle renderer. The `incompatibleCodexHelperModel` call check failed. |
| FF-23003 | `test/arch/work/acd-decision-review.test.mjs` | passed (230/02) | Replaced `readDecisions` in the revision reader. The shared reader assertion failed on `readDecisions`. |
| FF-23004 | `test/arch/session/acd-runtime-choice-owner.test.mjs` | passed (230/03) | Added `resolveDecisionReview` to the runtime invocation module. FF-15402 rejected the second resolver. |
| FF-23005 | `test/arch/work/acd-review-never-resumed.test.mjs` | passed (230/04) | Added the synthetic private marker `MARKER` to the reviewer input. The transcript exclusion assertion failed. |
| FF-23006 | `test/arch/loop/acd-loop-ask-single-home.test.mjs` | passed (230/05) | Removed the direct operator invocation guard from the coordinator. The skip authority assertion failed. |
| FF-23007 | `test/arch/work/acd-decision-review.test.mjs` | passed (230/06) | Replaced the run-start admission call with `noAdmission`. The order check failed on `work/src/commands/run-start`. |

## Verification evidence

### Third repair round on 2026-12-14

The Codex session running the second round stopped at 19:54Z on a content flag, with the 03
build still running and the 00 repair left in a separate checkout. Run `20261214T195250594Z-0006`
was cancelled. Its work and the 00 repair were checked and integrated on the main checkout.

- **Passed** · verifies → 230/03 tasks 04–06 (F-41, F-42, F-43). Both range owners were refused
  until each had its own review. A removed decision did not restore an earlier skip or clean
  verdict. Resume reported the changed set as outstanding. The F-42 boundary first counted the
  reviewer selection on an ordinary loop run, which records the revision at loop start. That turned
  230/06 driven E1 E3 E4 red. Only a coordinator attempt, its report or a resolution now sets the
  boundary, and the case passed again.
- **Passed** · verifies → 230/02 task 03 (F-35). The block is read in document order. A comment
  marker inside a diagram is diagram text, and a fence inside a comment is hidden. The reviewer's
  reproduction now changes the revision when five loans become six. An unclosed diagram stays in
  the revision, and a comment still hides only its own text. The case failed before the change.
- **Passed** · verifies → 230/04 tasks 15, 16 and 18 (F-25, F-26, F-44). History must be an earlier
  `DECISIONS.md` or `ARCHITECTURE.md` in the work stream, and a source must be code. A request, the
  owner's story and a Markdown source were refused on both runtimes. ADR-009 keeps review references
  on the public brief, so the check sits in the driver. A permission change to the ignored local
  settings made the review incomplete. A verify drive naming the active decision run was refused
  before any launch on both runtimes. All three cases failed before the change.
- **Passed** · verifies → 230/00 task 09 (F-33). A sealed path that Git expands beyond the sealed
  set makes the review unavailable. DEL, C1 controls and line separators are escaped in the
  argument line, which still parses to the original filename.
- **Build checks** · 36 suites passed on tree `7e2e352`: the suggested reach of the diff, FF-23004
  and FF-23006. Validation returned `[]`. Doctor reported no errors.
- **Build evidence** · verifies → F-15. In one detached checkout at `80778b6b`, each story's repair
  was reversed for the build start and restored before completion. The sealed paths matched each
  repair exactly: 7 for 03, 3 for 02, 6 for 04, 2 for 00 and 5 for 05. 05's repair at `9738bf1d`
  had not been reviewed. A later 02 commit changed the context of its `decision-review.mjs` hunk,
  so that hunk was reversed by hand. Every capture ends on the same tree.

### Security reviews on rebuilt changes

Verifies → F-15. The plan gate reads the completed security review for the story’s current build.

| Story | Build run | Security review run | Verdict |
| --- | --- | --- | --- |
| 230/01 | `20261214T172641671Z-0003` | `20261214T174240662Z-0004` | findings |
| 230/07 | `20261214T164649805Z-0003` | `20261214T164758390Z-0004` | clean |

The 04 review on run `20261214T170501618Z-0007` was incomplete. The workspace changed
while it was running. The obsolete gate on `6c98c8d6` was interrupted after the example
change. Neither supplies an acceptance verdict.

### Security repair checks on 2026-12-14

- **Passed** · verifies → 230/02 tasks 03–04 follow-up. The three named suites
  on `29738a1` passed. Comments are removed before scanning for diagram openers.
  Normalisation now keeps each field's own replacement target. The tests change
  only the visible loan limit or the target in Settles.

- **Passed** · verifies → 230/02 tasks 03–08. Text between diagram fences changed the
  digest. Diagram content alone did not. The reader required matching replacement
  content for plain, bold, italic and inline code references. Unaddressable ADRs,
  malformed decision headings and repeated fields all prevented coverage. The light
  helper repaired the decision register reader. The owner integrated it, updated the
  revision reader and ran twelve focused cases and five named suites on `86ff4a1`.
  All passed. The malformed examples apply the lesson from m05/R4. Validation and
  doctor found no errors. Inline structural, behavioural, craft and security checks
  found no further blocker in this change.

- **Passed** · verifies → 230/00 tasks 06–09. A changed test between passes prevented a
  fix from inheriting the prior scope. New work directory source stayed in the review and
  a subsequent edit invalidated the verdict. Both legacy build spellings were gated. A
  large sealed diff used a literal argument array including a filename with spaces,
  brackets and an asterisk. Running that array excluded the status and run files.
  A standard helper implemented the capture checks. The build owner integrated the
  admission and handoff changes and ran 17 focused cases and 14 named suites
  (`689f505`). All passed. The preflight and baseline checks followed m228/00/R1,
  m229/02/R2 and m129/04/R1. Validation and doctor reported no errors. Inline
  structural, behavioural, craft and security checks found no further blocker in this delta.

- **Passed** · verifies → 230/05 tasks 06–08. Three failures reproduced before the
  change. Seven focused cases passed afterwards. Relabelling D2 preserved the pending
  token while a new operational D3 stayed excluded. A mixed answer left the question open.
  A delivered return survived a competing skip and was acknowledged once. The answer and
  skip operations now use the same lock. The delivery test covers both sides of the
  handoff as suggested by m131/07/R3. Of ten named suites, one case also failed on the
  base. Its isolated replay passed without a code change. The validation, controls and
  doctor checks returned no errors. Inline structural, behavioural, craft and security
  checks found no further blocker in these repairs.
- **Security review of 01** · run `20261214T174240662Z-0004` found no blocker and
  one important follow-up, F-34. It concerns task-level code reviews.

- **Passed** · verifies → 230/04 tasks 14–17. The historical session field, ignored sibling
  run and second launch each reproduced before the fix. Both runtime fixtures excluded
  the historical identifier and denied a public launch on an active run. The coordinator
  still launched once. An ignored peer run, peer heartbeat batch and local configuration
  edit each invalidated the result. Reports with duplicate top-level and escaped nested
  keys failed. A formatted report with quotes and colons inside strings passed.
- The standard helper owned the duplicate-field check in `report.mjs`. The build owner
  wrote the regression tests, integrated the other changes and ran all 16 focused
  cases and four named suites on tree `3517c2d`. All passed. Validation returned no
  findings. Doctor found no error or unresolved control. Inline structural, behavioural,
  craft and security checks found no further issue in these four changes.
  The preflight observation in m222/01/R2 informed the zero-launch check. As in
  m26/R8, the changes were isolated while other reviews were running.

### Repairs after the second decline on 2026-12-14

- **Passed** · verifies → 230/04 task 01, interactive Codex → Claude on v2, and task 13.
  This interactive Codex session authored a fictional ensemble schedule in a disposable work
  directory. The project used this repository's installed v2 workflow and existing checkout trust,
  with a separate AOF home. The rehearsal and both live invocations left configuration unchanged.
  The first live session wrote five hook events and exposed F-23. The new regression test failed
  before the repair. Nine focused cases passed after it, including the installed hook with and
  without prior events and all seven rejected changes in task 13. On run
  `20261214T174103197Z-0002`, the real Claude launch used Sonnet at high effort, sent the
  installed lens path and omitted three synthetic private markers from the prompt and input.
  Claude session `7a52e13e-0d7e-43db-8cdc-adc2c7ef1aa2` returned a complete, clean report
  bound to owner 978125, revision `95588237` and the review run. AOF reported `covered`.
  The temporary work directory was removed. The earlier run below used a driven origin.

- **Passed** · verifies → 230/04 tasks 09, 10 and 12, FF-23005 and FF-23006.
  Both runtime fixtures passed the reviewer run and owner directory through the child environment.
  A skip and an answer for another owner were refused without altering that owner's finding.
  The Claude binding used a test trust store for a lane, a main checkout with opt-in, a previously
  trusted main checkout and a main checkout without consent. Only the last refused. No test granted
  the operator's consent. Public direct and nested briefs were refused. Admission ignored
  uncoordinated and retried results and kept the unanswered finding despite a later clean result.
- **Passed** · verifies → 230/04 task 11 and task 01 input boundary. Both fixture transports
  supplied the complete 22,000-character decision and 4,000-character history separately from the
  short launch text. Editing or replacing the input invalidated settlement. In a fresh v2 project,
  a live Codex session read 33 invented scheduling ADRs (12,597 characters) on revision
  `adda59ac`. Review `20261214T165525651Z-0001` returned a complete finding citing ADR-033
  at line 98. It explained how adding a music school required a service deployment. AOF parked
  the question. This check used the fictional scheduling example.
- **Passed** · verifies → 230/04 task 00 E2, The scheduling review connects decisions across milestones.
  On 2026-12-14 two fresh Codex sessions used the installed v2 library example and fictional
  scheduling projects. Both received an earlier timetable contract as approved history.
  Review `20261214T172323573Z-0002` cited ADR-101 and ADR-201 and traced the requirement for
  a central release. After the release dependency was removed, `20261214T172358347Z-0002`
  cited ADR-101 and ADR-202. It explained why a second school still needed manual approval
  and distinguished the revised ADR-201. Both reports were complete and parked F1.
- **Passed in fixtures** · verifies → 230/05 task 05 and E8–E9. A change of ordinal, question
  and presentation whitespace preserved the reason and its source run. A changed decision,
  citation, affected party, consequence or duplicate on either side required a fresh answer.
  The earlier live E12 observations predate ADR-010. A different account of the impact can
  still require a new answer.
- **Build checks** · 43 focused cases passed for the first change, followed by the 26-suite
  AOF run on `4e4ae7a`. Both answer-retention cases passed, followed by the four-suite
  AOF run on `b8197b2`. Both named runs exited zero. The inline structural, behavioural,
  craft and security checks found no further blocker for the repaired cases. The independent
  security lens is recorded separately.
- **Build evidence** · verifies → F-15. Using one detached checkout across stories 00–05 and 07,
  we replayed each story’s declared engineering changes from the pre-230 tree `8a6b2297`
  against the final sibling versions. Each replay used AOF build start and completion, syntax
  checks, validation and doctor. The sealed path sets matched the applied patches exactly
  (26, 24, 9, 36, 39, 26 and 16 paths respectively). The main checkout accepted each original
  record in a security review dry run. No plan step was waived. A dry run supplies no verdict.

### Re-verification on 2026-12-14

The target was `68b72606`, after the repair build for F-01 to F-14. The live trials used
disposable projects with isolated AOF homes. These sessions confer no review credit on the implementation.

**Automated.** A sharded run of 618 suite files ran with an isolated home: the whole `test/arch` set,
the eight golden lanes, every usage-text suite naming `aof work` or `aof mesh`, and every suite changed
since `8a6b2297`. It executed 4,878 of 4,878 cases in 99 units with no failing unit, in 32.7 minutes.
Three units went red under pool load and green alone. They are the 180/01 E15 memory pick timeout,
the 156 resumed-loop case and the advertised-paths launch announcement. Each has a fixed wait, and
none was introduced by 230. The seven fitness controls passed in that run.
Logs are under `.tmp/test-sharded/2026-12-14T13-36-22-929Z`. No whole-tree gate ran. A clean
worktree was prepared at `68b72606`, but F-16, F-19 and F-20 return 04 to build, so the one gate
belongs to the repaired commit.

**Security-review plan step** · verifies → each story plan's `security-review` step.
All eight plans require it, and no story had a run with that lens. The builds were driven by a
session, not the loop, so the loop's security lens never ran. Inline self-review leaves no
record. `aof work drive review <story> --review <file>` with `lens: "security"` and the current build
dry-ran for each story. Only 06's capture is still current. The other seven refuse
`review-capture-unavailable`, because later sibling repairs edited files inside their declared
scope, which ADR-001 counts as stale. 06's security review ran on Claude session
`a3338d90-1a28-4f7d-bc6f-1f4e882bd41e`, review run `20261214T134248844Z-0003`, against build
`20261214T013342100Z-0002` and change `6eb4a576..13e4c286`. It returned clean with no findings.
Separately, a read-only security judge reviewed the whole code change, `8a6b2297..68b72606`
without tests or the manifest, against SECURITY.md. Its three findings were checked against
the code and appear as F-16, F-17 and F-18. That judgement is not a plan-step record.

**Live checks**

- **Passed (Claude half)** · verifies → 230/00 task 01, The printed command works in live Claude and Codex sessions.
  A disposable v1 project with `work.agents.codeReview` on Claude built 03/00 with review deferred,
  in build run `20261214T135108608Z-0001`, change `c545f3f3..7711da7c`. The first build attempt
  stopped at the trust screen until `aof work auto-approve --trust` ran. In a new process
  `aof work status 03/00 done` refused `code-review-missing` and printed `aof work drive review 03/00`.
  That exact command ran Claude session `5ee85698-79f1-4ad8-9868-5927203f5ec2` on review run
  `20261214T135321397Z-0002`. Its report named the same story, build and change, with one
  non-blocking finding. A copy with the subtraction changed to addition was refused as stale.
  The original went in-review → in-progress → in-review → done on the same pass. With the Codex
  half from 2026-12-13, the scenario is complete.
- **Passed (rows 1 and 2), partial (rows 3 and 4)** · verifies → 230/04 task 01, Installed reviewers run independently across runtimes and prompt versions.
  - v1, interactive Claude → Codex: a Claude Code session authored the decisions. Codex sessions
    `01a274d5-4907-7c21-9e0d-3e8b6c143f12` and `01a274d6-8bec-7973-b007-71eb187a784d` ran on
    `gpt-6.3-astra` at high effort with read-only sandboxes. Their reports named owner 01, the
    revision and the review run. Neither held the private marker in the deciding run brief.
  - v1, driven Codex → Claude: the first launch stopped at the trust screen (F-19). After the
    folder was trusted, Claude session `3f9c9b07-ad4a-4d41-86be-749571688c0a` ran on sonnet at
    high effort on review run `20261214T140910623Z-0003` and returned a clean report for the
    requested owner, revision and run. Its transcript holds no marker and no deciding session ID.
  - v2, driven Claude → Codex: the first refine wrote about 11 KB of decisions, and the review was
    refused for input size (F-20). A second refine, asked for two short ADRs, was reviewed by Codex
    session `01a274e6-a296-73e1-a8c3-4ec67f214aed` on run `20261214T141320816Z-0003`, clean, with
    the recorded model and effort and no marker.
  - v2, interactive Codex → Claude: the Codex origin was a driven app-server session, not an
    interactive one. Claude reviewed only after the trust screen was answered by hand (F-19).
- **Passed except carry-forward** · verifies → 230/06 task 03 E12, A live reviewer challenges the decisions before the first task.
  - v1, Claude author with Codex reviewers: the first review raised F1 on ADR-001 and F2 on ADR-002.
    F1 was kept with a reason, and F2 was returned from a separate process. Refine superseded only
    ADR-002 with ADR-003. One fresh session reviewed revision `55f37289` and challenged ADR-001
    again, reworded, so it was asked again. After it was retained, the first task file appeared at
    14:07:19Z and build `20261214T140735582Z-0000` started at 14:07:34Z.
  - v2, Codex author with Claude reviewers: the same sequence ran on milestone 05. Claude sessions
    `3c16ee45-9f34-4f9e-94ef-72dbf3b4a38f` and `86bd5f98-f5f2-42ee-a122-ce3f3ff55629` reviewed
    revisions `e8fb8dbd` and `71d8b3f3`. Refine superseded only D2 with D3. While review was owed,
    refine and `--all --dry-run` refused. The first task file appeared at 15:01:51Z and build
    `20261214T150333130Z-0002` started at 15:03:33Z. The first review's CLI returned 15 minutes
    after its valid report (F-21).
  - Findings appeared only when the private request steered the decisions away from the SPEC's
    purpose. Sound designs came back clean.
  - In all three live revision cycles, including 2026-12-13's, each re-review reworded the kept
    finding. Under ADR-007 and 05 E9 that is a new finding, so it was asked again and the answer
    did not carry forward (F-22).

The Claude trust screen was cleared for these scratch projects in the operator's
`~/.claude.json`. Four entries come from `aof work auto-approve --trust`. Two, under
`live-e12-v2`, come from a helper answering Claude's own dialog.

### Earlier verification on 2026-12-13

On 2026-12-13 the verification target was `3c5fd596`. Each live trial used a disposable
project and a separate AOF home. Only synthetic cases were submitted to live reviewers.
The sessions below belong to those trials. They confer no review credit on the implementation.

### Automated checks

Ran the repository harness on registered case names matching `230/0[0-7]` or
`FF-2300`. The first pass hit two permission errors creating the fixture home.
With the harness allowed to create that home, **62 of 63 passed**. All seven declared
controls and all six 07 cases passed. The single remaining failure was F-06.
The harness also selected one 228 audit case referring to FF-23001.
The clean detached worktree passed dependency preparation and the supply-chain audit.
After the fleet check refused its dependency location, `node scripts/ui-build.mjs`
succeeded in that same tree. Vite reported a chunk-size warning. The smoke check then
passed with only `.tmp` and `.vite-temp` in the UI dependency directory. Moving those caches
aside reproduced the refusal. I restored them afterwards.

The [regression gate](REGRESSION.md) at `3c5fd596` recorded **not-finished** at 23:01 UTC.
All 264 units produced logs. The 120-minute deadline expired during isolated retries.
On the same checkout, `aof work regression-gate 230 --resume` refused because the
runner had not written its completion report. The gate has no whole-tree verdict.
A fresh gate on the repaired commit is required. No unfinished unit counts as a failure.

The first pass also showed F-06 on the only failing case among 56 labelled 230.
Isolated retries reproduced the lookup ceiling, phase list, worker reach and live-stream
failures. A separate harness run reproduced both brief shape failures and the checks for
question ownership, scope flags and record mapping. The earlier build comparison documents
the golden and stamp failures. These observations support individual findings independently
of the gate result. Child-process deadlines and unconfirmed first-pass failures remain
unresolved pending a completed run.

### Live checks

- **Codex passed, Claude blocked** · verifies → 230/00 task 01, The printed command works in live Claude and Codex sessions.
  Built 03/00 with code review deferred, restarted the CLI and requested `done`. Both
  installations refused with `code-review-missing`. Ran the printed `aof work drive review 03/00`.
  Codex session `01a2713a-a405-7630-8bb9-b0081414e5b0` returned a clean report for build
  `20261213T210611539Z-0000` on review run `20261213T210637046Z-0001`. A copy in which
  I changed the subtraction to addition was refused as stale. The original survived
  in-progress → in-review → done with the same build and pass. Claude stopped at
  `blocked_screen` without a session ID. Its acceptance and stale trials remain open.
- **Passed** · verifies → 230/01 task 01, A live Codex catalogue accepts the inherited tier before the installation breaks.
  In a v2 Codex installation with isolated homes, read the native catalogue (12 IDs), picked
  `haiku` for light and `gpt-6.1-sol` for standard, then ran `aof work drive <phase> 01/01 --dry-run --json`
  for refine, build, review and verify. All four exited 0 with light inheriting the session,
  the standard pin intact and the default `gpt-6.3-astra`. Moved the shared v2 workflow
  contract aside. All four exited 1 with `runtime-asset-missing`, the path and `aof work update`.
  Restored the file. No runs or session transcripts were minted.
- **Passed with a pinned model** · verifies → 230/04 task 00 E3, An unseen comparison distinguishes coupling from client ownership.
  Presented two separate observatory designs to fresh v2 Codex sessions without expected verdicts.
  Session `01a2713e-ace4-7761-a7ea-4cc6adec36e0` cited ADR-001 line 2. It explained why a second
  observatory following the published schema still needed a shared archive release to add its decoder.
  Session `01a2713e-acda-7d62-a570-e21f970161f0` accepted client-side decoding and returned clean.
  Checked reports on runs `20261213T211100577Z-0001` and `20261213T211100592Z-0001` named owner 03
  and revisions `5cc36207` and `129e6d51` respectively. See F-01 for the unpinned trial.
- **Partial** · verifies → 230/04 task 01, Installed reviewers run independently across runtimes and prompt versions.
  Installed both prompt versions, recorded the choices at the decision checkpoint and invoked
  the printed drive in a new process. V1 and v2 Codex with `gpt-6.3-astra` and high effort
  returned checked reports on distinct sessions. Both Claude trials with `sonnet` and high effort
  returned `Session did not complete` with no session ID. The fixtures used synthetic decisions
  and private markers. The interactive Claude → Codex and driven Claude → Codex origins, driven
  Codex → Claude and interactive Codex → Claude reports, and live input isolation across the
  four combinations remain unverified. Scripted input checks do not discharge those rows.
- **Partial** · verifies → 230/06 task 03 E12, A live reviewer challenges the decisions before the first task.
  Added two decisions before any task in disposable v1 and v2 installations. In v1, Codex session
  `01a27140-37d6-7433-aafe-e3fcbf50b5e5` challenged both choices on revision `f53afa8c`.
  Kept F1 for the pilot until May, restarted the CLI, recovered F2, returned it and received
  only ADR-002 for revision. Added ADR-003 superseding ADR-002. One fresh session
  `01a27141-9005-75c3-8aef-7b2a348ee149` reviewed `f52f426d` and questioned only ADR-001.
  Its affected party, consequence and question changed, so the CLI asked again. This trial
  cannot prove carry-forward for identical findings. I supplied the same synthetic keep reason
  again. After `retained`, I added the first task at 21:18:41 UTC. Build `20261213T211841314Z-0000`
  then ran and passed the isolated revocation check. Claude authorship on v1 and the v2
  reverse handoff also remain open.
- **Passed** · verifies → 230/07 task 02, The Codex build report agrees with observed launches in orchestrated mode.
  With 03/00 ready and 03/01 dependent, started one milestone build and story build
  `20261213T210617381Z-0000`. Launched one named `aof-helper-light` for a read-only search of
  twelve declared files while I implemented the balance calculation. The search was independent
  of the arithmetic edit and identified consumers 1, 5 and 11. It earned search credit only.
- **Passed** · verifies → 230/07 task 02, The Codex build report agrees with observed launches in solo mode.
  Repeated the request under solo on story build `20261213T210640964Z-0000`. Solo precluded
  a helper, so I searched inline and found the same three callers. No helper launched.

In both 07 trials I reviewed the changed function, its callers, behaviour, clarity and access
to data inline. I ran `node --test test/balance.test.mjs` (1/1 each), `git diff --check`,
validate and doctor (zero errors). Each dispatch listing before and after showed bound one and
no lanes. After the story entered review, `work next 03 --through-review` named 03/01.
Both trials stopped before its build. Neither helper activity nor these trial checks satisfy
a separate security-review step in the real plans.

## Findings

| id | Observed | Type | Severity | Triage | Routed to | Status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | A Codex decision checkpoint with high effort and no model spent two of three attempts without starting a session. A diagnostic trace showed `choices.refine.model (flag): must be a non-empty choice`. The driver supplies null for an inherited choice. The same input worked with the advertised model. | Defect | Blocker | Distinct from m229/F-06 and m229/F-04, which concern selection across plan steps or items. Exercise the native resolver with omitted choices. | 230/04 task 04 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-02 | Three managed stamp checks fail on the new Claude decision-review workflow. Its generated HTML header is outside the recognised marker forms. | Regression | Blocker | The workflow introduced in `2bdf38b2` differs from the hash-comment documents in m53/F-18. Keep the detection and single-marker checks. | 230/04 task 05 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-03 | 28 tree comparisons fail across project init (2), work init (9) and work update (17). Commits `2bdf38b2` and `dda63f6d` added the review workflows and changed checkpoint prompts without corresponding baselines. | Regression | Blocker | These are fixture deltas, distinct from installed asset drift in m57/F-57-01-4. Review the output after F-02, then use the golden runner and rerun without update. | 230/06 task 04 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-04 | FF-7106 attributes both decision workflows to unrelated manual, review and teach members. The per-member render retains all workflows. | Regression | Blocker | Unlike m188/F-12, the extra outputs have no relationship to the declared source. Correct isolation and keep the missing-sibling guard. Leave 188 and 189 alone. | 230/06 task 04 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-05 | 229/07 E3 runs a dry loop against the real completed milestone. Readiness ends the loop before the expected autonomous message. | Test defect | Blocker | Already done at `8a6b2297`. Different from the stale fixture names in m229/F-11. Exercise an actionable fixture without reopening 229. | 230/06 task 05 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-06 | 230/00 task 02 fails at work-item-status-lifecycle.test.mjs line 1210. A code report submitted to a decision run is refused as `review-result-invalid`. The test exits before checking acceptance or the truncated change ID. | Test defect | Blocker | Distinct from m222/F-02 on a legacy build. Check the early rejection separately and use valid decision evidence for the gate test. | 230/00 task 03 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-07 | FF-16004 measured 775 modules for `work find 160` against 773. The item status and plan readers now import review-capture and decision-review respectively. | Regression | Blocker | Different imports from m224/F-05 and m172/F-172-04. Check the synchronous paths before changing any ceiling. | 230/00 task 04 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-08 | The fleet board smoke test exits at line 686 before building. A clean prepared checkout has the toolchain at the workspace root and no apps/ui/node_modules. | Test defect | Blocker | A path assumption in an intact checkout, distinct from worktree damage in m66/F-34. Check availability through the workspace and keep the real build assertion. | 230/06 task 06 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-09 | FF-22907 leg 4 cannot parse the refusal for `drive continue`. The list includes build but its matcher rejects the hyphen in decision-review. | Test defect | Blocker | Distinct from the schema pin in m222/F-09. Verify the full current list and keep checking retired spellings. | 230/04 task 06 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-10 | Two 54/03 checks of graded and ungraded loop briefs fail on the additional capture key at loop-record-reaches-the-redrive.test.mjs lines 152 and 338. | Test defect | Blocker | New build evidence changes the key set. Unlike m81/F-81-E, the issue is independent of grading recovery. Exercise both brief shapes. | 230/00 task 05 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-11 | 131/01 flags the service argument `asks: loopAskRequestServices` at the drive binding as a new writer. | Regression | Blocker | Recurs after m229/F-11 and m131/F-131-05. The same source sweep mistakes an argument for a stored question. Preserve the one-writer check. | 230/05 task 04 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-12 | FF-5301 measures 205 reachable modules in the configured worker facade against 202. | Regression | Blocker | This is a new dependency set since 229, distinct from the 191 and 193 closures. Trace the additional imports before admitting any increase. | 230/04 task 07 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-13 | FF-16801 rejects the duplicate item type to document mapping in decision-review/driver.mjs line 23. | Defect | Blocker | Recurs after m210/F-08. Use the shared record mapping to choose the approved objective and retain the input boundary. | 230/04 task 08 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-14 | FF-21301 rejects the truthiness check for `--all` in the checkpoint handoff at coordinator.mjs line 78. | Regression | Blocker | No prior candidate. Preserve the strict whole-scope guard and verify that autonomous mode is independent. | 230/06 task 07 | Fixed at `68b72606`; green in the 2026-12-14 sweep |
| F-15 | All eight story plans require `security-review`, and no story has a passing security-review record. Only 06's build capture is current. 06's review is recorded clean on run `20261214T134248844Z-0003`. The other seven refuse `review-capture-unavailable` because later sibling repairs edited files inside their declared scope. Each move to done is refused `plan-step-missing`. | Gap | Blocker | Same class as m129/F-50: a build driven outside the loop lacks the evidence the loop would have written. This is a distinct incident. Departs from m126/F-36: nothing was fabricated here. The reviews were never run. The stale captures follow ADR-001 as designed. | Rebuild all seven stale captures, then run the security lens on each | Closed: every story holds a clean security review of its current build (table above), with no waiver |
| F-16 | The decision reviewer launches without `AOF_RUN_ID` or `AOF_RUN_ITEM_DIR` (`decision-review/driver.mjs`, `launch`), unlike the code-review drive. The operator-only guards on `--skip-decision-review` (`coordinator.mjs`) and decision answers (`resume.mjs`) test only those variables. So a reviewer launched by a direct drive can skip or answer another owner's review, and the result is recorded as operator consent. | Defect | Blocker | No prior candidate. This breaks T4 and FF-23006's "automated invocations cannot manufacture a skip". Found by the independent security judgement and confirmed in the code. | 230/04 task 09 | Fixed at `3960b5b3`, both launch fixtures passed |
| F-17 | `aof work run-start` stores a forged `phase: "decision-review"` brief with a self-chosen reviewer. The direct drive runs it without `brief.coordinated`. `decisionSubject` then counts the newest clean result for a revision, even over unanswered findings for that revision. | Defect | Non-blocker | Needs a session with a shell to forge records against its instructions, which SECURITY.md's residual risk accepts. Departs from m57/F-57-M-1, a second ceiling home rather than forged evidence. | 230/04 task 12 | Fixed at `3960b5b3` for supported commands |
| F-18 | Relabelling D2 as operational can restore a prior clean review of D1 alone while the challenge to D2 is unresolved. | Defect | Blocker | Reopened on the same cause. The earlier triage missed reuse of the old subset verdict. | 230/05 task 06 | Closed: review `20261214T211328249Z-0012` raised only F-45, then `20261214T222127728Z-0014` was clean |
| F-19 | On Claude the decision reviewer stops at the folder-trust screen in any checkout Claude has not trusted. `launch` passes no `trustWorktree`, while the code drive passes `laneTrust`, so `aof work auto-approve --trust` does not help. The CLI says only "Session did not complete", spends an attempt and records no session. This explains 2026-12-13's Claude "Session did not complete" rows. | Defect | Blocker | Departs from m229/F-02, a lane halt that exited 0. Here the launch skips the trust step itself. Reproduced outside any sandbox in three projects. | 230/04 task 10 | Fixed at `3960b5b3`, four trust cases passed |
| F-20 | The driver inlined evidence in an 8,000-character prompt and truncated history at 1,200 characters per file. The decision set in 230 alone exceeded that limit. | Design defect | Blocker | Honours m72/F-72-AS, m126/F-22 and F-23, and m127/F-10 and F-22: the same 8,000-character ceiling meeting real milestone content. Here the driver refuses where the brief compiler condensed. ADR-006 chose "keep the existing one-turn size bound", so refine supersedes that choice first. | ADR-009 and 230/04 task 11 | Fixed at `3960b5b3`, live Codex confirmed |
| F-21 | When the reviewer omits the completion sentinel, `aof work drive decision-review` waits for the 15-minute idle fallback after its report is valid. Measured: report at 14:31:58Z, return at 14:47:01Z. | Defect | Non-blocker | Departs from m69/F-69-V4, a binding of the idle constant. Here no early check for a valid report exists. | backlog `story_decision-review-evidence-holds-its-ground` | Deferred |
| F-22 | A kept answer never carried forward in three live revision cycles, two on 2026-12-14 and one on 2026-12-13. Each re-review reworded the finding on the unchanged choice, so ADR-007 and 05 E9 treat it as new and the operator answers the same challenge again. The SPEC's operator check, "the first answer is honoured", cannot be shown with live reviewers. | Design question | Non-blocker | No prior candidate. The code follows ADR-007 and E9. Whether an answer should follow the unchanged decision rather than the finding's wording is the operator's call. | ADR-010 and 230/05 task 05 | Fixed at `6c98c8d6` for uniquely matched concerns |
| F-23 | A real reviewer appends its own heartbeat queue events and the decision driver invalidates the otherwise unchanged review. | Defect | Blocker | No prior candidate. The installed hook wrote five valid events to the active item's queue. The earlier fixtures did not run the hook. | 230/04 task 13 | Fixed and verified on the live v2 handoff |
| F-24 | The history handoff includes the session named in a decision’s Taken field. | Defect | Blocker | No earlier match. Only the current register used the safe field selection. | 230/04 task 14 | Closed: review `20261214T193220091Z-0015` did not reopen it |
| F-25 | A clean verdict survives edits to an ignored sibling run or local override. | Defect | Blocker | The earlier scope findings concern revisions and builds. The extra hash comparison here covered only the owner and main config. | 230/04 task 15 | Closed: review `20261214T211328801Z-0017` did not reopen it |
| F-26 | The public code review route can relaunch a currently coordinated decision review by run ID. | Defect | Blocker | Unlike F-16 and F-17, the run was created legitimately. Its stored flag cannot prove the caller holds the coordinator lock. | 230/04 task 16 | Closed: its test gap is F-46, clean on review `20261214T222128886Z-0019` |
| F-27 | A duplicate JSON field can overwrite a finding with a clean verdict. | Defect | Blocker | The earlier parsing incidents concern process output or composite keys. JSON decoding here loses the first value before the shape check. | 230/04 task 17 | Closed: review `20261214T193220091Z-0015` did not reopen it |
| F-28 | A keep reason ending in “or return” is accepted as a definite keep. | Defect | Blocker | The conflict is in parsing the first answer. F-22 concerns preserving a previous answer. | 230/05 task 07 | Closed: clean on review `20261214T222127728Z-0014` |
| F-29 | A reasoned skip can discard a return delivered before acknowledgement. | Defect | Blocker | The writer is authorised. Delivery and skip can race before the owner records the answer. | 230/05 task 08 | Closed: clean on review `20261214T222127728Z-0014` once F-45 let its steps run |
| F-30 | An intervening test edit can disappear between the prior capture and a fix baseline. | Defect | Blocker | The earlier concurrent edits involved other gates. This gap occurs within the inherited build scope. | 230/00 task 06 | Closed: review `20261214T192234709Z-0008` did not reopen it |
| F-31 | The capture omits undeclared source under the work directory. | Defect | Blocker | Unlike m129/F-29, Git already listed the changed file. The directory filter dropped it. | 230/00 task 07 | Closed: review `20261214T192234709Z-0008` did not reopen it |
| F-32 | The legacy continue phase is a build at capture time but bypasses the decision check at launch. | Defect | Blocker | F-17 concerns minted decision reviews. Here the phase translation happens too late. | 230/00 task 08 | Closed: review `20261214T192234709Z-0008` did not reopen it |
| F-33 | The large diff instruction names both trees without limiting paths. | Defect | Blocker | The earlier handoff issues concern startup. This instruction can disclose excluded records after launch. | 230/00 task 09 | Closed: clean on review `20261214T225031857Z-0014` |
| F-35 | An indented closing fence swallowed decision text up to the next diagram. | Defect | Blocker | The defect is in diagram removal. | 230/02 task 03 | Closed: clean on review `20261214T211329126Z-0010` |
| F-36 | A supersession with the same target can clear a different replacement. | Defect | Blocker | Matching only the ID ignores conflicting replacements. | 230/02 task 04 | Closed: review `20261214T194407148Z-0008` did not reopen it |
| F-37 | A formatted ID evades the operational replacement check. | Defect | Blocker | The reader assumed unformatted references. | 230/02 task 05 | Closed: review `20261214T194407148Z-0008` did not reopen it |
| F-38 | A level-three decision heading made the review exempt. | Defect | Blocker | The register reader skipped the entry before validating it. | 230/02 task 06 | Closed: review `20261214T194407148Z-0008` did not reopen it |
| F-39 | A recognised ADR heading can produce no block and an empty review. | Defect | Blocker | The revision reader ignored a missing block reported by the extractor. | 230/02 task 07 | Closed: review `20261214T194407148Z-0008` did not reopen it |
| F-40 | A repeated decision field preserved the prior digest despite a conflicting value. | Defect | Blocker | The reader overwrote earlier field values. | 230/02 task 08 | Closed: review `20261214T194407148Z-0008` did not reopen it |
| F-34 | A task-level review handoff can supply its own captured change and expected identity. | Defect | Important | A task has no story capture recovery. F-06 concerns a different report type. The story review and acceptance checks remain separate. | backlog `story_task-review-uses-local-evidence` | Deferred |
| F-41 | A range drops the one-run decision reviewer after the first owner. | Defect | Blocker | Earlier range failures involved a timeout or a halt. Here the next owner could proceed. | 230/03 task 04 | Closed: clean on review `20261214T211328038Z-0008` |
| F-42 | Restoring an older decision set reactivates an expired skip or clean result. | Defect | Blocker | F-29 concerns a delivered answer on the same revision. This failure crosses a revision boundary. | 230/03 task 05 | Closed: clean on review `20261214T211328038Z-0008` |
| F-43 | A resume describes changed decisions as covered. | Defect | Important | F-18 changed membership. This admission check was correct but its printed verdict was stale. | 230/03 task 06 | Closed: clean on review `20261214T211328038Z-0008` |
| F-44 | A public refine brief can supply the original request as history. | Defect | Blocker | F-20 concerns size. The issue here is who can select documents. | 230/04 task 18 | Closed: clean on review `20261214T222128886Z-0019` |
| F-45 | Run inside a loop session, the operator cases of `review-stays-cold.test.mjs` inherit `AOF_RUN_ID` and the operator guard refuses their answers, so F-29's delivery and skip steps never run. | Test defect | Blocker | Honours m230/F-16: the guard is correct, and the fixture must state that it acts as the operator. No other candidate applied. | 230/05 task 08 | Closed: clean on review `20261214T222127728Z-0014` |
| F-46 | The F-26 verify case counts the coordinator's launch on a fresh fixture, not on the run the public caller named. | Test defect | Important | No prior candidate. Task 16 requires the same reserved run to stay usable once. | 230/04 task 16 | Closed: clean on review `20261214T222128886Z-0019` |
| F-47 | `yarn-installation/extracted kernels cannot import core…` is red: `work/src/commands/run-start.mjs` imports `@aof/contracts/legacy-run-values` (added at `c0477894`) outside its declared ports. | Regression | Blocker | Recurs after m178/F-01, m161/F-01, m175/F-01, m145/F-145-01 and m172/F-172-03: a kernel import added without its allowlist entry. The leaf is already allowed for a dozen sibling modules. | 230/00 | Closed: clean on review `20261214T225031857Z-0014` |
| F-48 | A loop that halts before its first phase run, such as 406's halt at the decision gate, prints `aof work resume <ref>`, and resume refuses `resume-not-started` because no run carries the loop declaration. The answer to a decision finding prints the same command. | Defect | Important | Departs from m130/F-03, a resume that walls after a halt for a different cause. 230 makes the halt common by gating refine before any phase run. | story 237 (`237_story_autonomous-runs-settle-decision-reviews`) | Deferred |
| F-49 | Under `--autonomous`, a decision finding halts the loop until the operator answers, so an autonomous run cannot continue past a decision review. ADR-007 and ADR-009 keep every disposition with the operator. | Design question | Important | Honours m230/F-16: keep and skip stay guarded. Proposed: an autonomous run returns the finding to refine and re-reviews within its attempts, while keep and skip stay with the operator. | story 237 (`237_story_autonomous-runs-settle-decision-reviews`) | Deferred |

The fourteen stream-wide recalls and their 47 candidate verdicts
are in FEEDBACK.ndjson. The 33 individual comparison failures are listed in STATE.md.
They predate story 07. Only the live-stream dependency is known to predate the milestone.
The eight 2026-12-14 recalls (F-15 to F-22) are recorded on 230 with `aof memory record-recall`.

## Validation

On 2026-12-14, after the third round:

- **Validity** — `aof work validate 230 --json` returned `[]`.
- **Health** — `aof work doctor 230 --json`: zero errors and 12 warnings. One warning notes that 230/01
  has no RETROSPECTIVE.md. Its retrospective ran, recorded both recalls and found no lesson.
- **Pre-gate sweep** — 595 architecture and usage-text suites. Three reds and four units that ran out of
  time under load. F-47 was real. The rest passed on a clean checkout with cloned modules and the UI build.

On the repaired tree, 74 focused cases passed across 24 suite files selected by story
and fitness function, including FF-23001 through FF-23007. Validation returned `[]`.
Controls reported 33 warnings, zero errors and zero plan errors. Doctor reported 15
warnings (eight rubric joins, four file dates, numbering, runner and dependencies),
zero errors and no unresolved controls. The original 46 task files include seven manual scenarios
and no UAT. All finding tags resolve. Task 13 adds one further feature with executable coverage.

On 2026-12-14, after this round's records:

- **Validity** — `aof work validate 230 --json` returned `[]`.
- **Loop** — `aof work controls check` exited 0, with 8 plans and 0 errors.
- **Traceability** — 230/04 tasks 09 to 11 carry `@finding-F-16`, `@finding-F-19` and
  `@finding-F-20` and await a build. The other scenarios are covered by the sweep and the live
  checks above, except the scheduling exercise and carry-forward (F-22).
- **Health** — `aof work doctor 230 --json`: zero errors and 12 warnings, with no
  `control-unresolved` at either severity.

On 2026-12-13:

- **Validity** — `aof work validate 230 --json` exited 0 and returned `[]`.
- **Loop** — `aof work controls check --json` exited 0. It reported 33 registry warnings
  and no errors, including zero plan errors for eight plans.
- **Traceability** — fails. The 00 task 02 outline stops early. Thirteen new bug tasks still
  need passing evidence. All fourteen finding tags resolve. The seven original manual scenarios
  are accounted for above, including open combinations. No UAT or design inspection applies.
- **Health** — `aof work doctor 230 --json` exited 0 with zero errors and 11 warnings.
  These cover the number gap at 122, runner checks, eight rubric joins and
  dependency edges. There were no unresolved controls.

## Accept decision

### Milestone accepted on 2026-12-15

**230 accepted on a gate override.** All eight stories are done, each on a clean security review of its
current build, with no step skipped. Gate 3 was red only on FF-11902 and FF-12701, both fixed at
`0f2f9371` and green with the golden work-stream suite in a clean checkout. The override row in
REGRESSION.md cites that evidence. F-21, F-34, F-48 and F-49 are in the backlog.

### Acceptance on 2026-12-14

**230/00, 02, 03, 04 and 05 accepted.** Each passed its plan's security-review step on a clean
review of its current build. No step was skipped or waived:

| Story | Build run | Security review run |
| --- | --- | --- |
| 230/00 | `20261214T221959791Z-0011` | `20261214T225031857Z-0014` |
| 230/02 | `20261214T224905882Z-0011` | `20261214T225031804Z-0012` |
| 230/03 | `20261214T224911881Z-0009` | `20261214T225031854Z-0010` |
| 230/04 | `20261214T222005840Z-0018` | `20261214T222128886Z-0019` |
| 230/05 | `20261214T222012280Z-0013` | `20261214T222127728Z-0014` |

The 02 and 03 builds hold only the F-47 allowlist line, which both stories declare. Their repairs
were reviewed clean before it, on `20261214T211329126Z-0010` and `20261214T211328038Z-0008`.
230/00's first review returned a malformed report, and its second a blocker from the review
checkout's linked modules. Both runs are kept. F-21 and F-34 stay in the backlog.

**Gate 3 red, reds fixed.** The row of 2026-12-15T00:48:52Z on `6e37af37` is red on two controls. FF-12701
found the decision driver parsing item folder names beside a `readdir`. The F-44 history check now places
items through `listItems`. FF-11902 read the F-33 fixture's temporary repository, named `root`, as the
tree. At `0f2f9371`, both controls, the affected suites and `test/golden/work-stream.test.mjs` alone passed
1,111 of 1,111 cases in 17 minutes in the clean checkout. Five work-stream chunks did not finish in the
gate, which ran 12 workers on six cores.

**F-48 and F-49 go to a new story.** The operator routed both to backlog
`story_autonomous-runs-settle-decision-reviews` on 2026-12-15.

### Acceptance after the repairs

**Milestone open.** Accepted stories on 2026-12-14 include 230/01, 230/06, 230/07. Each passed its required security step without a waiver.

**230/04 declined at security review.** Run `20261214T175442827Z-0012` reviewed build
`20261214T175053275Z-0011` and returned F-24 through F-27. Tasks 14–17 return to build.
The gate on `6e741f12` was interrupted for these changes after 12.7 minutes. Its red
row records no verdict and supplies no acceptance evidence.

**230/05 declined at security review.** Run `20261214T180223801Z-0008` on build
`20261214T175121831Z-0007` reproduced F-26 and reopened F-18. Tasks 06–08 cover
F-18, F-28 and F-29. Story 04 owns the shared F-26 repair.

**230/00 declined at security review.** Run `20261214T181728171Z-0006` on build
`20261214T175111491Z-0005` found three blockers (F-30 through F-32).
Task 09 also addresses F-33 in the same review path. Finding recall used the
lexical results after the ranking helper timed out.

**230/02 declined at security review.** Run `20261214T184941691Z-0004`
reported six distinct decision parsing and membership issues. F-35 through F-40
return to build in tasks 03–08.

**230/02 returned for two more cases.** Review `20261214T192500327Z-0006`
reopened F-35 for a diagram marker in a comment and F-36 for different targets
in Settles and Decision. Tasks 03 and 04 now cover both examples.

**230/00 returned on F-33.** Review `20261214T192234709Z-0008` found a
directory replacement could still expose a sibling run via an otherwise literal
path. A control character in a filename also reached the terminal. Task 09
covers both parts of the handoff.

**230/02 stopped at the review limit.** Review `20261214T194407148Z-0008`
reopened F-35. The three rounds found six, two and one blocker respectively.
At `packages/work/src/decision-review.mjs:47`, an HTML comment opener inside
a diagram consumed visible text through an arrow in another diagram. Changing
a loan limit from five to six left the same digest. No fourth review ran.

**230/03 returned to build.** Review `20261214T185703113Z-0005` found
two blockers and one incorrect resume message. The regressions in tasks 04–06
reproduced both missing refusals and a stale claim of coverage.

**230/04 returned to build.** Review `20261214T193220091Z-0015` reduced
four blockers to three. F-25 and F-26 now cover permission changes and a
verify launch using the active review ID. Task 18 addresses F-44. The six
finding recalls for these two stories used lexical results after ranking timed out.

### Earlier decisions

**Declined again on 2026-12-14.** F-01 to F-14 are fixed and the targeted sweep is green.
Four blockers remain open:
- F-16, F-19 and F-20 return 230/04 to development. The status verb confirmed in-review →
  in-progress. F-20 first needs refine to supersede ADR-006's input bound.
- F-15 is the operator's: seven stories cannot clear the plan's security-review step without
  either a skip or a new build capture. 06 holds a clean security review.

**230/06 accepted on 2026-12-14.** It has no open blocker. Its security review passed on run
`20261214T134248844Z-0003` against its current build, its suites were green in the sweep, and its
live E12 passed apart from F-22. 00, 01, 02, 03, 05 and 07 stay in review on F-15 alone.
No whole-tree gate ran. It belongs to the repaired
commit, from the clean worktree. F-17, F-18 and F-21 are deferred to the backlog. F-22 awaits the
operator's decision. No skip, override or `--skip-step` was used.

**Declined on 2026-12-13.** The whole-tree gate did not finish. F-01 through F-14
require development in 00, 04, 05 and 06. The status verb confirmed all four moves
from in-review to in-progress and `work next 230 --through-review` selected 230/00.
The remaining stories stay in review. Live evidence is incomplete in 00, 04 and 06.
The local plans still require security review. There are no UAT scenarios.
No skip or override was used.
