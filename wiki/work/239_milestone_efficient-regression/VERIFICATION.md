---
doc: verification
updated: 2026-12-21
---
# 239 · Efficient regression verification

## Project trial for milestone 22

**21 December 2026 · Focused verification**

In temporary Workforce checkouts, comparing `3880799` with the green `5b4c01d` detected changed product files including `apps/central-dashboard/src/pages/agent.tsx`. Comparing `4921da9` with the green `62e1a20` accepted the completion records. Neither replay launched a gate.

The busy and quiet Workforce CLI probes and three load checks passed. The AOF fixture retained a resumable checkpoint after refusal and rejected a misleading marker alongside real test results. The named-batch test kept both failing suites visible after 200 diagnostic lines with repeated case names. A real interrupted Linux run is still needed to measure time saved.

Replaying the recorded 134-suite batch from 20 December at 19:04:47.996 UTC through the text renderer produced one summary line with 28 failures in `directory-arch.test.ts` and one in `portal-arch.test.ts`. No suite was rerun.

## Project trial for milestone 21

**20 December 2026 · Focused verification**

The original Workforce 21 run selected three suites at `dffc38c`. A temporary checkout without the project’s local test history selected two with that explicit base. Both omitted `portal-shell`. With automatic selection the same checkout used `f03c758` and selected all 212 suites, including `portal-shell`. No project tests were launched in this replay.

Temporary Git fixtures exercised isolated and mixed SPEC commits, a root commit, a previous green gate and a manual preview narrower than the gate. After a recall changed FEEDBACK.ndjson, the next pinned batch refused to start and the preview required current evidence again. The full regression gate remains mandatory. The effect on elapsed verification time still needs a live measurement.

The wider run passed 208 cases outside the installation snapshots. All 24 failures concerned the changed refine and verify instructions. After regenerating and reviewing the snapshots, all 52 init and update cases passed, including the customised project. The separate runtime and architecture group passed 35 cases. Scoped validation found no issues in 231–235 or 239. No new milestone acceptance was performed.

## Project trial for milestone 20

**19 December 2026 · Focused verification**

Both project configurations enable `work.regressionPreflight`. The launch derives its own base from the last full green row or the commit adding the milestone SPEC. An unavailable base expands coverage. The preflight uses existing item receipts and preserves the full gate, targeted plan and checkpoint paths.

The 05b6174 reproduction selected 204 suites from base 022baa2. A fixture checked missing, failed, incomplete, changed-content and changed-runner evidence. A separate store test retained individual results for 204 suites. The added checks can cost a second full inventory when selection is broad. Measure the cost in the next trial.

The CLI fixture held the first request, reported two outstanding suites and recorded exactly one green gate after both named cases passed. Downstream commit f03c758 enables the check and documents the Linux commands. The historical reproduction launched no project tests or counted gate.

## Reassessment

**18 December 2026 · Reopened.** The earlier acceptance below is historical.

Guardrail verification widened a focused check to the whole project. After commit 069fbaca restricted verification to the named suite, the first project still had older build-harness and retrospective instructions on both Claude and Codex.

Select the approved file through the project runner. Refuse missing selection support, spillover or ambiguous examples. The project-local update changed the four expected procedures, skipped 187 files and deleted none. Reinspection returned no deployment warnings on either checkout. Treat replay, proof and the milestone regression gate as distinct operations.

The selection and focused fix tests covered named proof, spillover, ambiguous cases and refusal to widen a retry. The run below was scoped to AOF. No CRM proof or regression gate is implied.

AOF run `20261218T150335244Z-cba9a7240605-6189` passed all 170 cases across 11 named suites covering 231–235 and 239. This was a fresh focused run. The regression gate and acceptance remain open.

AOF doctor reported no errors. The repository numbering gap and partial dependency coverage remain. Without configured control runners or a rubric report, doctor could not verify registration of the three controls or match the nine stories to execution reports.

### Workforce checkout trial · 18 December 2026

Workforce run `20261218T165147317Z-915adc3f7982-70246` verified only the approved 10/R4 suite. Run `20261218T165604308Z-b5ec2188e6f3-76946` selected only `scripts/gate/busy-launch.test.mjs`. Both plan-only cases passed. In an isolated copy, bypassing `busyReason()` caused only the busy case to fail.

The existing single-file runner and report configuration were retained. The project test map now names both suites and describes when a targeted plan is appropriate. Project doctor passed the instruction, suite and resume checks. The only other warnings concern optional managed tools. No counted gate ran.

**Before acceptance**

Review the targeted evidence. The real VM threshold still needs calibration. No full regression timing result or CRM acceptance is claimed.

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23901 | `test/arch/testing/acd-one-selector-one-changed-set.test.mjs` | passed | The test inserted a second specifier expression into the command text. The scan named the command and line. |
| FF-23902 | `test/arch/testing/acd-test-record-one-writer.test.mjs` | passed | Passed a second source naming the store to storeWriterProblems. It reported “other.mjs names the test-record store”. |
| FF-23903 | `test/arch/grade/acd-gate-result-is-evidence.test.mjs` | passed | Substituted a named result and a widened run for whole-tree evidence. Both left the acceptance condition false. |

## Findings

| id | finding | severity | disposition |
| --- | --- | --- | --- |
| F-01 | The imported Markdown fence parser in targeted.mjs triggers the single-selector control at line 21 because it constructs a regular expression. | Blocker | Resolved in 239/01 with fixed fence recognition. The unmodified control and negative probe passed. |
| F-02 | A malformed saved hold could be mistaken for permission to launch. | Blocker | Resolved on 46a69162. A negative test covers the invalid saved state. |
| F-03 | Retry advice compared the interrupted result directly. The gate architecture check rejected the duplicate comparison. | Blocker | Resolved on 1a7af6f0 using isNotFinishedRow. The isolated control passed all nine cases. |
| F-04 | The native inventory assertion and TAP helpers changed the runner fingerprint. | Blocker | Reviewed the runner diff against cf1af4b2. Updated the outer fingerprint on cbf55507. The execution, isolation and integration region pins and mutation checks stayed unchanged. |
| F-05 | A fixture exceeded its 60-second launch deadline and another CLI fixture returned empty output during a startup delay. | Environment | Kept deadlines intact. Added an explicit exit and output check to diagnose the latter. Isolated the two fixtures for independent retries. |

## Coverage review

The proposal from `cf1af4b2` through the integrated code recommended full
coverage. It reached 233 suites directly or through controls and marked
98 paths unresolved, including work records. This was an advisory result.
D4 records the reviewed local scope. The initial inspection found the following.

- The package change exports the tested planner. No dependency or lock
  changed. The workflow adds an advisory comparison to independent results.
  The supply-chain audit, workspace import audit, copied core, test registry
  and CI report fixtures check these interfaces.
- Runtime changes affect the testing guide advice, managed commands and
  timestamps on an unchanged upgrade. Installer, render, prompt, manifest,
  loop, golden init/update and application assembly checks cover those paths.
- Named suites cover planning, diagnosis, receipt reconciliation, spec proof,
  operator decisions and the same three controls used at acceptance.
- Before and after inventories retained all 17,594 original case names with
  multiplicities and all 66 native paths. The integrated plan enumerated
  17,693 registrations before the F-02 test and 17,694 afterwards across 1,425 files. A real two-worker sharded check
  on two grade suites and one native file ran 28/28 registered cases. The native wrapper counts as one registration.
- The controlled work-stream comparison exercises reads, writes, independent
  observation, shuffled ordering, isolation and deliberate drift through both
  drivers. Independent CI retains the complete production golden matrix,
  remaining integration features and cargo. No hosted result is claimed.

## Verification evidence

| Verifies → | Check | Observed |
| --- | --- | --- |
| 239/00 E1–E2 | Preview and repeat both runtime updates | Local guide and opt-outs preserved. Repeat preview skipped all 261 outputs. The corrected loop-start fixture passed 32 cases. |
| 239/01 E1–E2 | Whole-item fixture with committed, local, untracked, renamed and deleted paths | Explained reasons and fallback. No runner launched during planning. |
| 239/02 E1–E2 | Replay nine ranges, withhold known outcomes, inject a later miss | All 17 sampled failures included, including three from 236. Seven broad fallbacks. Two bounded changes proposed one of 1,354 suites each. Missing reports remained inconclusive. |
| 239/03 E1–E2 | Count launches in a 40-suite repository, then change a shared fixture | Only the two affected CLI suites repeated for the prerequisite. Shared consumers widened the retry. The real assembly check identified a missing UI build and passed 8/8 after preparation. |
| 239/04 E1–E2 | Change one private reader, then shared inputs and environment. Verify signed fixtures | Only the changed reader reran. Later red, skipped and interrupted results invalidated passes. Local group 32/32 and gate group 90/90 during build. |
| 239/05 E1–E2 | Replay a fourth request with a runtime switch and a new commit | One question. No equivalent trial. Reopen required a separate recorded approval. An invalid local hold could not grant consent. |
| 239/06 E1–E2 | Kill the controlled runner mid-pack and resume | Completed positions survived. Outstanding positions ran once. Corruption, stale inputs and empty reports failed closed. Legacy recovery is file-level. |
| 239/07 E1–E2 | Compare the two drivers and native units | Launches fell from nine to two. In three probes the old/new pairs took 9.03/6.50, 7.59/10.75 and 6.48/2.17 seconds. No consistent speed ratio. Missing and duplicate units failed. |
| 239/08 E1–E2 | Race two writers and restart after 22 minutes | All 1,253 previous samples plus both new samples survived. The nine-minute follow-up reported 31 minutes and no incomplete pass. |

## Measurement

Verifies → 239/08 E3. Ran `node scripts/benchmark-verification.mjs --samples 5 --contended`
on a prepared Intel i9-8950HK (6 cores, 12 logical CPUs, 32 GiB), Darwin
24.6.0 x64, Node 24.14.1. Initial one-minute load was 6.12. Each run used
the same 19 cases across eight pure, child-process, native and integration
units. Worker widths rotated. Times below are milliseconds, nearest rank.
With five observations p95 is the maximum.

| Workers | Completed | Wall p50 | Wall p95 | Worker sum p50 | Worker sum p95 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 5/5 | 1837.6 | 1939.1 | 3559.8 | 3716.7 |
| 4 | 5/5 | 1116.4 | 2327.9 | 4089.9 | 5086.8 |
| 8 | 5/5 | 1143.6 | 1580.6 | 4965.4 | 6699.8 |

All 15 finished within two minutes with no interruptions. The separate
fault probe identified the planted failure after 124.7 ms, recorded a
119.8 ms retry and detected a forced interruption. The experiment took
22.526 seconds. Run 20261216T003711015Z-0002 records the comparison.
The broader 80-case compatibility check took 239.8 seconds during build.
A two-minute feedback target therefore depends on selecting a focused check.

## Inline review

Behaviour, implementation, structure and security were reviewed in this
session. T1 rejects unsigned, incomplete, mismatched or superseded receipts.
T2 uses recorded answers only. Review found that an invalid local state
could otherwise resemble approval. A focused negative test now rejects it.
T3 requires the matching checkpoint inventory and proof of completion.
The test fixture signs with ephemeral keys. Deployment of a trusted CI
publisher and key remains an operator responsibility.

## Accept decision

AOF accepted 239 on 2026-12-16 at 01:08 UTC. All nine stories were done.
On clean commit `cbf55507`, ten named `aof test` runs with `--item 239`
and a reason covered the exact 44 entries in SPEC once each. All **810
cases passed**. The native group counts each file once and includes one
control. No full inventory run, override or human sign-off was used.

| Selected checks | Suites | Passes |
| --- | ---: | ---: |
| Command contract and runner fingerprint | 1 | 39 |
| Focused fixes | 1 | 26 |
| Both delivery methods | 1 | 25 |
| Golden comparisons | 6 | 72 |
| Evidence and gate decisions | 6 | 140 |
| Runtime installation and upgrades | 13 | 244 |
| Native files and inventory control | 1 | 67 |
| Runner, assembly and packaging | 8 | 135 |
| Selection and replay | 6 | 53 |
| Gate result control | 1 | 9 |

`aof work regression-gate 239` reconciled the ten receipts in
[REGRESSION.md](REGRESSION.md) without launching tests. `aof work status 239 done`
rechecked them and accepted the benchmark. The acceptance audit had zero
errors. It warned that the audit lacked registration data for three controls.
All three appeared in the assembled inventory and passed in the named runs.

### Time to decision

- Verification run 20261216T003724486Z-0003 began at 00:37:24.486 UTC.
  The last required result arrived at 01:07:21.563. The gate recorded green
  at 01:07:48.976. AOF wrote the accepted status at 01:08:00.
  **Approximately 30m 36s through acceptance**, including review, setup,
  interruptions, retries and reporting. This exceeded the ten-minute typical
  target and ran 36 seconds over the 30-minute end-to-end target. The operator
  accepted the result within the two-minute tolerance recorded in D5.
- The CLI measured **23m 54.403s** from the first named request through the
  gate. It counted 23 requests including two unfinished attempts. The earlier
  review and final acceptance fall outside that counter.
- Two attempts of the 26-case CLI group hit the fixture deadline on the final
  revision. After three startup probes took 0.093, 0.107 and 0.092 seconds,
  the isolated group passed in 69 seconds. Other current results stood.

The first candidate, `46a69162`, exposed F-03 through F-05. The first
correction, `1a7af6f0`, passed the isolated control and the evidence group.
We stopped its remaining queue when the original planning result exposed
F-04. Two interrupted requests remain in the history. No earlier result
was credited to the final candidate. This project has no verified declaration
separating the inputs of all 44 suites. Consequently even a narrow source
correction invalidated their earlier passes.

One standalone Node probe took 29.333 seconds to report 0.030 seconds
of process uptime. During another stall all four new Node processes showed
zero CPU time after 63 seconds, before AOF could record their requests.
These delays are included in the end-to-end time. The observations identify
startup as a source of delay without establishing a host-level cause.

## Harness follow-up

This evidence preceded the reopening of 239/03 and records the original basis for [D6](DECISIONS.md#d6--test-scope-during-harness-work).

### CRM selection replay

Used the paths from `879bdff..42acb5b` in property-intelligence-platform.
Checked that the local runner configuration and test roots matched that
revision. Ran AOF’s importer scan and advisory planner independently for
each input set against the same 317-suite inventory. No project tests ran.

| Input | Before correction | After correction |
| --- | --- | --- |
| 25 CRM source files | 87 | 87 |
| Same files plus `.aof/guardrails/15-R4.json` | 317 | 87 |
| Proposal record alone, without mandatory checks | Unmeasured | 0 |

The two 87-suite lists matched exactly, including 86 of the 167 feature
suites. The project passes basenames to Vitest. A static check of those filters
found 103 possible matches, including 101 feature suites. These are estimates
of runner scope. The originating session’s execution record was unavailable,
so this comparison cannot attribute the original launch to a particular command.
A separate guardrail verification would request only the reviewed check.

### Focused checks

All four focused groups passed. The groups overlap, so their counts are
reported separately. No full regression or fresh milestone acceptance ran.

| Group | Passing cases | Coverage |
| --- | ---: | --- |
| Final selection and guardrail checks | 188 | Seven suites covering named verification, missing selectors, both examples, skipped or ambiguous cases, CRM scope, retries, audit and shared configuration |
| Runtime and installation | 98 | Claude and Codex procedures across prompt versions, golden installation and update scenarios, gate instructions |
| Evidence | 124 | Report parsing, case attribution, audit acceptance, project isolation and importer boundaries |
| Controls and replay | 23 | FF-23901 through FF-23903, historical selection replay and bundle manifest |

The initial runtime test read the Codex entry point instead of its procedure.
The corrected test reads the rendered procedure. FF-7201 also identified two
copies of the file-selector diagnostic. The toolchain now owns that decision
for both audit and test commands. Both checks passed on rerun.
