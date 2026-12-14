---
doc: verification
updated: 2026-12-13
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
- **Open** · verifies → 230/04 task 00 E2, The portal replay connects decisions across milestones.
  Compared the requested inputs with SPEC and RESEARCH R4. The shipped lens already states the
  diagnosis. Automatic approval review blocked sending the other project's historical excerpts
  to Codex. Neither replay went ahead. The independent comparison below covers a different case.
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
| F-01 | A Codex decision checkpoint with high effort and no model spent two of three attempts without starting a session. A diagnostic trace showed `choices.refine.model (flag): must be a non-empty choice`. The driver supplies null for an inherited choice. The same input worked with the advertised model. | Defect | Blocker | Distinct from m229/F-06 and m229/F-04, which concern selection across plan steps or items. Exercise the native resolver with omitted choices. | 230/04 task 04 | Open |
| F-02 | Three managed stamp checks fail on the new Claude decision-review workflow. Its generated HTML header is outside the recognised marker forms. | Regression | Blocker | The workflow introduced in `2bdf38b2` differs from the hash-comment documents in m53/F-18. Keep the detection and single-marker checks. | 230/04 task 05 | Open |
| F-03 | 28 tree comparisons fail across project init (2), work init (9) and work update (17). Commits `2bdf38b2` and `dda63f6d` added the review workflows and changed checkpoint prompts without corresponding baselines. | Regression | Blocker | These are fixture deltas, distinct from installed asset drift in m57/F-57-01-4. Review the output after F-02, then use the golden runner and rerun without update. | 230/06 task 04 | Open |
| F-04 | FF-7106 attributes both decision workflows to unrelated manual, review and teach members. The per-member render retains all workflows. | Regression | Blocker | Unlike m188/F-12, the extra outputs have no relationship to the declared source. Correct isolation and keep the missing-sibling guard. Leave 188 and 189 alone. | 230/06 task 04 | Open |
| F-05 | 229/07 E3 runs a dry loop against the real completed milestone. Readiness ends the loop before the expected autonomous message. | Test defect | Blocker | Already done at `8a6b2297`. Different from the stale fixture names in m229/F-11. Exercise an actionable fixture without reopening 229. | 230/06 task 05 | Open |
| F-06 | 230/00 task 02 fails at work-item-status-lifecycle.test.mjs line 1210. A code report submitted to a decision run is refused as `review-result-invalid`. The test exits before checking acceptance or the truncated change ID. | Test defect | Blocker | Distinct from m222/F-02 on a legacy build. Check the early rejection separately and use valid decision evidence for the gate test. | 230/00 task 03 | Open |
| F-07 | FF-16004 measured 775 modules for `work find 160` against 773. The item status and plan readers now import review-capture and decision-review respectively. | Regression | Blocker | Different imports from m224/F-05 and m172/F-172-04. Check the synchronous paths before changing any ceiling. | 230/00 task 04 | Open |
| F-08 | The fleet board smoke test exits at line 686 before building. A clean prepared checkout has the toolchain at the workspace root and no apps/ui/node_modules. | Test defect | Blocker | A path assumption in an intact checkout, distinct from worktree damage in m66/F-34. Check availability through the workspace and keep the real build assertion. | 230/06 task 06 | Open |
| F-09 | FF-22907 leg 4 cannot parse the refusal for `drive continue`. The list includes build but its matcher rejects the hyphen in decision-review. | Test defect | Blocker | Distinct from the schema pin in m222/F-09. Verify the full current list and keep checking retired spellings. | 230/04 task 06 | Open |
| F-10 | Two 54/03 checks of graded and ungraded loop briefs fail on the additional capture key at loop-record-reaches-the-redrive.test.mjs lines 152 and 338. | Test defect | Blocker | New build evidence changes the key set. Unlike m81/F-81-E, the issue is independent of grading recovery. Exercise both brief shapes. | 230/00 task 05 | Open |
| F-11 | 131/01 flags the service argument `asks: loopAskRequestServices` at the drive binding as a new writer. | Regression | Blocker | Recurs after m229/F-11 and m131/F-131-05. The same source sweep mistakes an argument for a stored question. Preserve the one-writer check. | 230/05 task 04 | Open |
| F-12 | FF-5301 measures 205 reachable modules in the configured worker facade against 202. | Regression | Blocker | This is a new dependency set since 229, distinct from the 191 and 193 closures. Trace the additional imports before admitting any increase. | 230/04 task 07 | Open |
| F-13 | FF-16801 rejects the duplicate item type to document mapping in decision-review/driver.mjs line 23. | Defect | Blocker | Recurs after m210/F-08. Use the shared record mapping to choose the approved objective and retain the input boundary. | 230/04 task 08 | Open |
| F-14 | FF-21301 rejects the truthiness check for `--all` in the checkpoint handoff at coordinator.mjs line 78. | Regression | Blocker | No prior candidate. Preserve the strict whole-scope guard and verify that autonomous mode is independent. | 230/06 task 07 | Open |

The fourteen stream-wide recalls and their 47 candidate verdicts
are in FEEDBACK.ndjson. The 33 individual comparison failures are listed in STATE.md.
They predate story 07. Only the live-stream dependency is known to predate the milestone.

## Validation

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

**Declined on 2026-12-13.** The whole-tree gate did not finish. F-01 through F-14
require development in 00, 04, 05 and 06. The status verb confirmed all four moves
from in-review to in-progress and `work next 230 --through-review` selected 230/00.
The remaining stories stay in review. Live evidence is incomplete in 00, 04 and 06.
The local plans still require security review. There are no UAT scenarios.
No skip or override was used.
