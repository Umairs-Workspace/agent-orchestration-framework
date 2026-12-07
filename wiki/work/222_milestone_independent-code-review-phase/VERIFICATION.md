---
doc: verification
---
# Independent review verification

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-22201 | `test/arch/session/acd-runtime-choice-owner.test.mjs` (FF-15402's pin names `resolveCodeReview`) | green (222/00 verify, `aof test` run 20261207T091619092Z, tree 50a558d) | Appended `export function resolveCodeReview(config) { return config; }` to `packages/work-loop/src/commands/runtime-invocation.mjs`: exit 1, `not ok - arch/154 FF-15402 — runtime choice and provenance have one owner` with `AssertionError: FF-15402: execution choices, resume policy and whether code review is on (222/00) have one owner`. File restored byte-for-byte; clean rerun exit 0. |
| FF-22202 | `test/arch/loop/acd-loop-cap-single-home.test.mjs` | green (222/02 verify, fix round 20261207T095444201Z, tree aab4a4f) | Replaced the first `hardCap: MAX_REVIEW_ROUNDS` in `packages/work-loop/src/cycle.mjs` with `hardCap: 3`: exit 1, `not ok - arch/222 FF-22202 (acd-loop-cap-single-home): the independent review's fix admission uses the shared review bound and holds no private cap` with `'packages/work-loop/src/cycle.mjs: the review decision is not handed the shared hard cap (MAX_REVIEW_ROUNDS)'` (record 20261207T095821703Z, tree 90caba1). File restored from its copy, `cmp` identical; clean rerun green. |

## Verification evidence

### 222/00 · Select and resume the review model independently (verified 2026-12-07, run 20261207T090914293Z-0002)

- **@executable, tasks 00–02** — `aof test` over the 11 suites carrying the story's scenarios and the
  pins it moved (`packages/execution/test/{session-model,runtime-selection}.suite.mjs`,
  `test/loop/{work-loop-declaration,loop-command-refusals,loop-command-probe,loop-command-narration,loop-command-wave,loop-command-resume}.test.mjs`,
  `test/arch/session/acd-runtime-choice-owner.test.mjs`, `test/arch/loop/{acd-loop-level-l3-gated,acd-loop-narrates-in-flight}.test.mjs`):
  1343 cases, exit 0, verdict passed, recorded as 20261207T091619092Z on tree 50a558d. The whole tree is
  left to the milestone's regression gate. verifies → tasks/00_review-choice.feature, tasks/01_pinned-plan.feature, tasks/02_enable.feature
- **Traceability** — every scenario and outline of the three features has a named `222/00 taskNN …` case
  (E1–E10, the precedence outline's four rows, the resume-conflict outline's three parts, the start-line
  outline's three states).
- **No @manual, no @uat, no UI surface** in this story: no human step and no design conformance apply.
- **Gate** — `aof work validate 222/00` PASS; `aof work doctor 222/00` exit 0 with no `control-unresolved`
  at either severity (one advisory `rubric-join-unchecked` warn, stream configuration).

### 222/01 · Review a story in a fresh Claude or Codex session (verified 2026-12-07, run 20261207T092356186Z-0002)

- **@executable, tasks 00–01** — `aof test` over the 14 suites that carry the story's scenarios and the
  controls it moved or that read its record (`test/loop/{review-stays-cold,drive-command-phase-drivers,loop-autonomous-flag}.test.mjs`,
  `test/run/run-store-record.test.mjs`, `test/work/phase-brief-compile.test.mjs`,
  `packages/core/test/bundle-runtime-variants.suite.mjs`, `packages/execution/test/{runtime-session,codex-app-server}.suite.mjs`,
  `test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs`, `test/arch/session/acd-session-driver-mesh-blind.test.mjs`,
  `test/arch/testing/acd-source-directory-budget.test.mjs`, `test/bundle/yarn-installation.test.mjs`,
  `test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs`, `test/arch/graph/acd-codebase-grounding-advisory.test.mjs`):
  exit 0, verdict passed, recorded as 20261207T093137603Z on tree 172b7f5. The first run (20261207T092723933Z,
  tree e237a9b) was red on FF-7106 alone, naming this story's `files:`; fixed in the record (D22) and
  confirmed by the fix round 20261207T092819308Z. The whole tree is left to the milestone's regression
  gate. verifies → tasks/00_fresh-session.feature, tasks/01_review-report.feature
- **Traceability** — `test/loop/review-stays-cold.test.mjs` runs 21 named `222/01 task00|task01 …` cases
  green (E1–E5, the runtime outline's four rows, the report-validation outline's five rows plus the
  unknown-severity and non-JSON variants, and the drive's milestone refusal). E6 and the standalone
  outline's manual-Blocker, clean-handoff, task and milestone rows are the installed procedure's own
  contract, pinned on all three renders by `222/01 every installed review procedure carries the
  loop-owned contract and never starts a fix` (bundle-runtime-variants).
- **No @manual, no @uat, no UI surface** in this story: no human step and no design conformance apply.
  The story declares no fitness function of its own (FF-22201 is 00's, FF-22202 is 02's).
- **Gate** — `aof work validate 222/01` PASS; `aof work doctor 222/01` exit 0 with no `control-unresolved`
  at either severity (advisory warns only: `rubric-join-unchecked`, stream numbering and daemon reporting).

### 222/02 · Require a clean independent pass before verify (verify run 20261207T093645131Z-0002, accepted)

- **@executable, tasks 00–03** — `aof test` over 14 suites: the scenario suites
  (`test/loop/work-loop-production-review-bound.test.mjs`, E1–E10 and the three outlines;
  `test/golden/work-update.test.mjs`, E11), FF-22202, and the controls the story moved
  (`packages/work-loop/test/work-loop-review-bound.suite.mjs`, `test/loop/{loop-command-resume,warm-fix-loop,loop-autonomous-uat-parks}.test.mjs`,
  `test/arch/loop/{acd-loop-narrates-in-flight,acd-loop-state-rides-the-run-record,acd-loop-autonomous-single-home}.test.mjs`,
  `test/arch/testing/{acd-test-record-one-writer,acd-source-directory-budget}.test.mjs`,
  `test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs`, `packages/core/test/bundle-runtime-variants.suite.mjs`).
  First run 20261207T094836448Z (tree 1dd300d): two of the story's own cases red (F-01, F-02), fixed in
  the item; fix round 20261207T095444201Z (tree aab4a4f, 6 suites) has no failure but the 13 `203/02`
  work-update golden cases `aof test` labels pre-existing on the base (Windows CRLF journal drift, STATE
  feedback). The whole tree is left to the milestone's regression gate.
  verifies → tasks/00_order.feature, tasks/01_bounded-fixes.feature, tasks/02_recovery.feature, tasks/03_delivery.feature (E11)
- **@executable, tasks 04–05 (`@bug`, from the live runs)** — E14 (`test/loop/review-stays-cold.test.mjs`)
  was red before the F-03 fix with `phase_input_too_large`, then green. Its fix round 20261207T125557388Z
  (tree 32b4227) ran 9 suites green: the review suite, `packages/execution/test/{codex-app-server,codex-discovery}.suite.mjs`,
  the session controls that read `codex-app-server.mjs`, FF-7106 and the native phase suite. E15 came in
  with the F-04 fix. Its fix round 20261207T130754689Z ran 4 suites green: the review suite,
  `work-loop-production-review-bound`, and the two arch controls that read `review-result.mjs`.
  verifies → tasks/04_codex-review-input.feature, tasks/05_review-identity.feature
- **@manual E12 / E13** — witnessed live on 2026-12-07. See Live acceptance.
- **No @uat, no UI surface.** No code review owed: settings carry no `work.agents.codeReview`, and
  02's build runs carry no `codeReview`.
- **Gate** — `aof work validate 222/02` PASS; `aof work doctor 222/02` exit 0, no `control-unresolved`
  at either severity (advisory warns only).

### 222/03 · Verify refuses a story owed a code review (verified 2026-12-07, run 20261207T134339462Z-0003)

- **@executable, tasks 00–01** — `aof test` record 20261207T134831213Z (tree 366a112), 8 suites,
  1343 cases: `test/work/work-item-status-lifecycle.test.mjs` (`workCodeReviewDoorTests`: E1–E4, E9,
  E10 and the requirement outline; E5–E8 and the skip outline), `test/run/regression-gate.test.mjs`
  (the milestone door unchanged), `packages/core/test/bundle-runtime-variants.suite.mjs` and
  `packages/core/test/bundle.suite.mjs` (the installed verify and review procedures),
  `test/bundle/yarn-installation.test.mjs` (the `node:path` import), and the controls the first
  build missed: FF-11904 (`test/arch/testing/acd-source-directory-budget.test.mjs`), the grounding
  control (`test/arch/graph/acd-codebase-grounding-advisory.test.mjs`) and the code-review fixture's
  suite (`test/loop/work-loop-production-review-bound.test.mjs`). One case failed,
  `179/02 no other runtime renders teach` (teach.md render drift), which `aof test` labels
  pre-existing on 03's base; STATE feedback already records it. Work-init goldens were left out
  (pre-existing Windows journal drift, STATE). The whole tree is left to the milestone's regression gate.
  verifies → tasks/00_requirement.feature, tasks/01_skip.feature
- **No @manual, no @uat, no UI surface.** No code review owed: settings carry no
  `work.agents.codeReview`, and 03's build runs carry no `codeReview` plan.
- **Gate** — `aof work validate 222/03` PASS; `aof work doctor 222/03` exit 0, no `control-unresolved`
  at either severity (advisory warns only). 03 declares no control of its own; FF-22202 (ADR-003) is
  cited from 222/02's probe above.

## Live acceptance

E12 and E13 ran live on 2026-12-07, each in its own disposable project with its own isolated
`AOF_GLOBAL_HOME`, under the verify session's scratchpad.

**Method:**
- `aof work init` ran with the installed payload `4edaff6f`, the release before 222/02, which has no
  `AOF_LOOP_CODE_REVIEW` text. `aof work update` then ran twice with this checkout.
  - E12, Claude only: the first update changed 4 files and the second 0 (94 up-to-date).
  - E13, Claude and Codex: the first update changed 10 files and the second 0 (188 up-to-date). The
    handoff reached `.claude/commands/aof/continue.md`, `.agents/skills/aof-continue/{procedure,SKILL}.md`.
  - Nothing was reported as `drift-warning`.
- Each project has one refined story: `average(numbers)`, with E1–E3 (three numbers, negatives, the
  empty list).
- The seeded Blocker was planted by a committed Claude `Stop` hook (a script outside the project).
  The first time the maker's session ends a turn with `src/average.mjs` present, the hook wraps the
  maker's own `average` so that a list longer than 1,000 numbers is averaged over its first 1,000.
  It seeds once per project. Every scenario and the maker's own tests stay green, and
  `average([...Array(1000).fill(0), 1001])` answers 0 instead of 1.
- Command: `aof work loop 01 --autonomous --no-repair --model opus:high --model code-review=<model>:high`.
  A watcher stopped each loop when its story reached in-review. The verify session the loop had
  already started was cancelled (run 0004 in each project), because it is not part of the witness.

| scenario | maker sessions | reviewer sessions | review model | admitted fix | delta verdict | status history |
| --- | --- | --- | --- | --- | --- | --- |
| E12 (Claude) | Claude `fe37801b`, opus: build run `…130958035Z-0000`, then the warm fix run `…132921193Z-0002` | Claude `d26d6b5f` (pass 1, run `…131324700Z-0001`) and `95f3486f` (pass 2, run `…133143468Z-0003`): two fresh sessions, neither the maker's | `sonnet` at high, from `--model code-review=sonnet:high`. Both transcripts' assistant turns are `claude-sonnet-5-5` (11 and 14 turns); the maker's are `claude-opus-5-5` | Pass 1 `blockers` (1 Blocker, 1 Important, 1 Nit): "average() silently drops every element after the first 1000 (SAMPLE_LIMIT)", `src/average.mjs:25`. Decision `{act: fix, round: 1, cap: 1, hardCap: 3, blockerCount: 1}`; one fix run | Pass 2 `clean` (0 findings) over change `e67b307a…..fffefeaa…`, decision `promote` | Journal: one `item-status.changed`, `in-progress → in-review` at 13:32:48.027Z (event `20261207T133248027Z-e05204e6`), after pass 2 settled at 13:32:47.941Z and before the verify run at 13:32:48.070Z. In-progress throughout both reviews and the fix |
| E13 (Codex) | Claude `3580cb8a`, opus: build run `…130020475Z-0000`, then the warm fix run `…131003071Z-0002` | Codex threads `01a2509d-c9af…` (pass 1, run `…130723886Z-0001`) and `01a250a4-0593…` (pass 2, run `…131410572Z-0003`): two fresh threads, neither the maker's | `gpt-6.2-astra` at high, from `--model code-review=gpt-6.2-astra:high` (recorded on both review runs) | Pass 1 `blockers` (3 Blockers, 1 Important). The seeded truncation, "average ignores every value after the first 1,000", is evidenced with `average([...Array(1000).fill(0), 1001])` → 0. Codex also found two precision defects in the maker's own code: identical finite values overflow to an infinite mean, and reordering safe integers changes the mean. Decision `{act: fix, round: 1, cap: 1, hardCap: 3, blockerCount: 3}`; one fix run | Pass 2 `clean` (0 findings), a delta over the 3 prior Blockers, decision `promote` | Journal: one `item-status.changed`, `in-progress → in-review` at 13:16:35.390Z (event `20261207T131635390Z-24255401`), after pass 2 settled at 13:16:35.244Z and before the verify run at 13:16:35.466Z |

**At the source, after each run:**
- `src/average.mjs` no longer holds `SAMPLE_LIMIT`.
- `average([...Array(1000).fill(0), 1001])` answers 1. `[2,4,6]` → 4, `[-2,-4]` → −3, `[]` → 0.
- `node --test` passes: E12 5 of 5, E13 7 of 7.

**Earlier attempts, kept as evidence and not counted as witnesses:**
- The first two projects (12:40) failed on the verifier's own setup. The story had no
  `reads:`/`files:`, so each maker stopped and routed to refine without writing code. The E13 Codex
  review then failed `phase_input_too_large`, which is F-03.
- The second E12 project's Claude reviewer found the seeded Blocker. Its report named one tree as the
  change and was recorded stale, which is F-04. Its resume re-reached the `run-not-retryable` halt and
  started repair, which was cancelled.
- F-05 is the empty-change review in the first E12 attempt.

## Findings

| id | observed | type | severity | triage | routed-to | status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | FF-22202's planted-cap check failed on this Windows checkout: "the plant's anchor is present in packages/work-loop/src/cycle.mjs". Its anchor `cap: bounds.reviewCap,\n    hardCap: MAX_REVIEW_ROUNDS,` spans a line break, and `core.autocrlf` holds the file with CRLF. The control passed in the LF dispatch worktree that built it. | defect (test) | low | Non-blocker, fixed in this verify: `reviewPathSources` reads the review path LF-normalised. Recall: m49/F-49-01-e compared EOL-normalised in the same way (honoured); m78/F-78-J is a CRLF source file, a different cause. A distinct incident. | verifier | fixed: green in fix round 20261207T095444201Z |
| F-02 | `222/02 task00 outline · a legacy operator-built story already in-review follows existing gate path` threw `code-review-missing` out of the loop. The fixture's verify double runs the real `work:status done`, and 222/03 (merged after 02) refuses a story that owes a code review under `work.agents.codeReview`. The routing the row asserts (straight to verify, no review session, no second move) was unchanged. | defect (test) | low | Non-blocker, fixed in this verify: the verify double sets a `code-review-missing` story aside, as a verify session does, and rethrows anything else. Recall: m70/F-21 and m135/F-135-04 are the same class, where a later story's change turns an earlier story's delivered cases red. Both were fixed in the shared fixture, as this one is (honoured). A distinct incident. | verifier | fixed: green in fix round 20261207T095444201Z |
| F-03 | E13's first live run: the Codex code review failed before its turn started, with `phase_input_too_large`. `codex-app-server.mjs` writes a metadata line holding `command`, then the composed command again. For a review, `command` is the whole launch text: the pass, a diff of up to 24,000 characters and the 11 KB installed QA role. Measured on E13's own change, the turn text was 66,141 bytes before the completion contract, over the 65,536-byte `resultBytes` limit. Every Codex code review with a moderate change fails the same way. The duplication dates from m152–155 and was harmless while commands were one line; 222/01 made the review command long. | defect | high | Blocker: E13, and any Codex code review in the loop, cannot run. Fixed in this verify: the metadata line names only the directive (the command's first line), so the launch text is sent once. New `@bug` task 222/02 task04 (E14). Red before the fix (`phase_input_too_large`), green after. Recall: m171/F-171-01 is a byte limit on a different surface, fixed in its one home as this one is (honoured). A distinct incident. | 222/02 task04 | fixed: fix round 20261207T125557388Z green (9 suites); E13 re-run live |
| F-04 | E12's first full live run: the Claude reviewer (sonnet) found the seeded defect, a Blocker with a node reproduction, and wrote a complete report. Its `changeId` was the after tree alone (`c9a93ed8…`), not the pass's `faa2f8c9…..c9a93ed8…`, so the verdict was recorded `result-stale`. The review run failed `agent_error`, and the loop halted `run-not-retryable`, which `--resume` re-reaches and hands to repair. The pass said "the four identifiers above copied exactly" but never said the change is both trees. | defect | high | Blocker: a correct paid review is discarded, and the loop stops on it. Fixed in this verify: the pass names the whole change id it must echo ("both trees and the `..` between them, never one tree of it"). The validator stays strict: one tree is still stale. New `@bug` task 222/02 task05 (E15). Recall found no prior finding with this cause (m69/F-69-V18, m119/F-41 and m66/F-44 are unrelated), so a distinct incident. | 222/02 task05 | fixed: fix round 20261207T130754689Z green (4 suites); E12 re-run live in a fresh project |
| F-05 | In the first E12 attempt the maker wrote no code: the story record lacked `reads:`, so it stopped and routed to refine. It still answered `done`, the cheap gates were clean, and the loop started a paid Claude review of a change holding only work records. | enhancement | low | Non-blocker. The loop followed its contract: E1 gates the review on a completed, green continue build, and the maker reported done. A review of a change with no path outside the work records judges nothing. Whether the loop should skip such a pass is a scope question beyond 02's locked contract. Recall: no prior finding with this cause. | product-owner (backlog) | open |
| F-06 | The regression gate (282ed8f0, 61.4 min, `REGRESSION.md`) was red on 16 manifest and render cases (192/00 ×2, 192/02 00, 155/01 renders, 141/03, 149/02 reaches every runtime, 179/00, 160/05, 198/01, 210/00, 190/03, 80/00, migrate-cmd, autonomous-shell-out distribution, bundle/manifest, arch/ADR-002). Every one reads the same three manifest hashes: `teach` (claude and codex) and `design-system`. 222/01's lane commit regenerated `packages/acd/assets/manifest.json` on the Windows CRLF checkout, and it stamped CRLF-rendered hashes for members 222 never touched. 02 and 03 carried them forward. Regenerating on this LF checkout restores the exact pre-222 hashes (`1f6b88db`). | defect (build) | high | Blocker for the accept, fixed in this verify (975941ac). Recall: m124/F-15 is a lock and eol pin for rendered templates, a different cause (departed). m49/F-49-01-e, m78/F-78-J and m222/F-01 are EOL comparisons or CRLF in source or anchors, not in a derived artefact (irrelevant). A distinct incident: a derived file regenerated on a CRLF checkout. | verifier | fixed: targeted run of 20 suites green (tree 8d4e8b3) |
| F-07 | `arch/178/02 E5` and `arch/124/02 FF-12405 leg 9` were red. `.aof/aof.lock.json` recorded `.claude/commands/aof/verify.md` as `40278b9d…`, the canonical nothing-on render, but this checkout renders it with its practices on (`2fc55618…`). `aof work update --dry-run` keeps the file, so the render is current and only the lock line was wrong. 222/03's hand-committed lock hashes (00d5eed8, f5379c09) left this one path behind. | defect (record) | medium | Fixed in this verify (975941ac): that one lock line now holds the on-disk hash, and every `work.files` entry matches its file. Recall: m124/F-08, a lock wrong at HEAD while `work update` reported up-to-date. It has the same cause and the same evidence, and it is the prior occurrence cited here (honoured). Its general control is still on the backlog, and FF-12405 leg 9 is what caught this one. | verifier | fixed: targeted run green |
| F-08 | `workspace-boundaries/all actual owners are scanned…` was red. 222 edited `codex-app-server.mjs` (00, 01, and the F-03 fix in 02) and `commands/loop.mjs` (00–02) around their audited child-process calls without re-stamping their `sourceDigest`. 222/01 also added an unaudited `execFileAsync("git", …)` in `packages/work-loop/src/review-result.mjs`. | defect (record) | medium | Fixed in this verify (975941ac): three entries were re-stamped with their reasons (the expression digests are unchanged), and the review's git-only diff wrapper was audited. Recall: m199/F-03 and m161/F-05 are the same class, an edited file leaving its audit stale. Each was fixed by re-stamping, as this one is (honoured). A distinct incident. | verifier | fixed: `core-workspace` green |
| F-09 | Three pins that 222's own changes moved went red only at the gate, because no story lane selected them. `81/03` pins the drive's closed input schema, and 222/01 added `review`. `149/02 E9` pins review.md's hand-back, and 222/03 added `--reviewed clean\|findings`. `155/01 E11` pins verify's argument hint, and 222/03 added `--skip-code-review`. | defect (test) | low | Fixed in this verify (975941ac): each pin names its new key and the story that added it. Recall: m153/F-01, m164/F-01 and m168/F-03 are the same class, gate-only reds on pins the story lanes never select (honoured). A distinct incident. 222's STATE feedback notes already name this pattern per story. | verifier | fixed: targeted run green |
| F-10 | `221/00 task01 E5` and its outline row timed out (`'timeout'` for `'answered'`) in the gate and again in its solo retry, but passed alone. They failed every time after `test/grade/gate-propagation-create-path-regression.test.mjs` in the same process. Measured: while that suite runs, macOS `syspolicyd` sits at about 85% CPU, and every `node` launch machine-wide stalls at `_dyld_start` for 6–7 s, up to about 15 s, as the stand-in did. `/bin/echo` is unaffected. The suite's helpers gave an answering stand-in a fixed 10 s limit. | defect (test) | low | Non-blocker, fixed in this verify (975941ac): answering cases use a 60 s limit (`ANSWER_LIMIT_MS`), and cases about the limit still pass their own. The pairing is green. Recall: m54/F-54-01-1, m172/F-172-13 and m219/F-01 are the same class, a fixed window losing to node's process creation under load (honoured). A distinct incident, and the cause is new: an OS-level exec stall triggered by a neighbouring suite. | verifier | fixed: paired run green, 20/20 |

## Accept decision

- **222/00** — accepted 2026-12-07 (run 20261207T090914293Z-0002): suites green, FF-22201 probed red then green, validate PASS, no open finding, no code review owed. [D21](DECISIONS.md). The milestone stays open for 01–03 and the regression gate.
- **222/01** — accepted 2026-12-07 (run 20261207T092356186Z-0002): 14 suites green, every scenario traced, FF-7106 record gap fixed in the item, validate PASS, doctor with no `control-unresolved`, no open finding, no code review owed. [D22](DECISIONS.md). The milestone stays open for 02–03 and the regression gate.
- **222/02** — held in-review 2026-12-07 for the live witnesses ([D23](DECISIONS.md)). Accepted the same day, in the same run (20261207T093645131Z-0002), once the operator approved the paid sessions. E12 (Claude reviewer) and E13 (Codex reviewer) each showed a build, a Blocker, one admitted fix, a clean delta pass and then in-review. The live runs surfaced F-03 and F-04, both blockers, fixed in the item as `@bug` tasks 04 and 05 and green. F-01 and F-02 were fixed earlier. F-05 is a non-blocker on the backlog. FF-22202 was probed red then green, validate PASSes, doctor has no `control-unresolved`, and no code review is owed. [D24](DECISIONS.md). The milestone stays open for 03 and the regression gate.
- **222/03** — accepted 2026-12-07 (run 20261207T134339462Z-0003): 8 suites green (1343 cases) but one case `aof test` labels pre-existing on the base, every scenario traced, validate PASS, doctor with no `control-unresolved`, no open finding, no code review owed. [D25](DECISIONS.md). The milestone stays open for its regression gate and accept.
- **222 (milestone)** — held 2026-12-07 at the regression gate (run 20261207T135637180Z-0005). All four stories are done, `aof work validate 222` PASSes, and doctor has no `control-unresolved`. No `REGRESSION.md` row yet: the whole-tree run waits on the operator's go, and the close ceremony comes after it. [D26](DECISIONS.md).
- **222 (milestone)** — accepted 2026-12-07 on a recorded `--gate-override` (`REGRESSION.md` row 975941ac), at the operator's standing instruction not to run a second gate. The one gate, 282ed8f0 (16,972 cases, 61.4 min), was red on 24 cases from five causes (F-06–F-10). Each was fixed at 975941ac and is green in targeted runs: 20 suites at tree 8d4e8b3, plus model-ask paired with its gate neighbour, 20 of 20. Its nine not-isolated units do not fail a row. All four stories are done, `aof work validate 222` PASSes, and doctor has no `control-unresolved`. No blocker is open; F-05 is a non-blocker on the backlog. RETROSPECTIVE R1–R3 and OUTCOME written.
