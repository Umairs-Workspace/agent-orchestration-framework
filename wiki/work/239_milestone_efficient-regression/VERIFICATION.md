---
doc: verification
updated: 2026-12-16
---
# 239 · Efficient regression verification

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
  17,693 registrations across 1,425 files. A real two-worker sharded check
  on two grade suites and one native file ran 28/28 registered units of
  coverage. The native wrapper counts as one registration.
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
