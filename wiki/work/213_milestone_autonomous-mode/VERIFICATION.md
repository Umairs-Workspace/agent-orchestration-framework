---
doc: verification
---
# 213 · Autonomous mode — Verification

## Fitness functions

| id | enforced by | result | red probe |
|---|---|---|---|
| FF-21301 | `test/arch/loop/acd-loop-cascade-is-all.test.mjs` | passed | Changing the child-drive guard from `all` to `autonomous` triggered `child-drive.mjs: autonomous`. |
| FF-21302 | `test/arch/examples/acd-decision-id-parity.test.mjs` | passed | Allowing a leading zero in the map parser triggered `map question: D0`. |
| FF-21303 | `test/arch/loop/acd-loop-autonomous-off-is-today.test.mjs` | passed | Changing one word of the ordinary worker prompt triggered `launch argv changed`. |
| FF-21304 | `test/arch/loop/acd-loop-autonomous-single-home.test.mjs` | passed | Replacing the retry drive’s `declaration.autonomous` with `true` triggered the assertion naming `commands/loop.mjs` and the affected drive site. |

The four controls exercised their embedded failure probes in recorded run `20261129T224405440Z-5de03d9f3c6f-13543`.

## Verification evidence

- The source CLI composed `/aof:refine 09 --solo --all` and `/aof:continue 09 --solo --autonomous` in a disposable project. The same flag on repair returned `drive-autonomous-phase`. Verifies → 213/00 task 00 and 213/04 task 01.
- The live cross-story check used `aof work loop 00 --autonomous --level L2 --cap 3 --no-repair` with the installed Claude runtime and local fixture records. Refine run `20261129T232754606Z-0000` recorded D1 for `00/00 Q1`, citing the greeting policy and executable test. D2 deferred approval of mock page `m00`, citing export v1 and the missing mobile board. The loop then started continue on the independent print story. Verifies → 213/03 tasks 01 and 03 and the milestone manual scenario in STATE.md.

### Story acceptance

All seven stories passed scoped validation and doctor with zero errors and no unresolved controls. The loop registry reported warnings only. The two registered acceptance runs passed 274 cases in 15 suites (`20261129T233600550Z-7093d0c204f7-33661`) and 304 cases in eight suites (`20261129T233643426Z-7093d0c204f7-43958`). The four fitness controls exercised their embedded failure probes again. The seven status transitions succeeded on 2026-11-29. None of these story contracts declares human UAT.

| Story | Observable check | Task contracts |
|---|---|---|
| 213/00 | Cascade argv, retry, renamed asset slots and ordinary init/update goldens | [00](stories/00_story_the-cascade-is-called-all/tasks/00_the-loop-names-the-cascade-all.feature), [01](stories/00_story_the-cascade-is-called-all/tasks/01_the-refine-slots-are-named-all.feature), [02](stories/00_story_the-cascade-is-called-all/tasks/02_nothing-an-operator-sees-changes.feature) |
| 213/01 | Register fields, missing evidence, duplicate identifiers, installed template and artifact manifest | [00](stories/01_story_a-decision-is-recorded-with-its-evidence/tasks/00_a-decision-is-written-down-with-what-it-rests-on.feature), [01](stories/01_story_a-decision-is-recorded-with-its-evidence/tasks/01_the-doctor-judges-the-register.feature), [02](stories/01_story_a-decision-is-recorded-with-its-evidence/tasks/02_the-register-ships-as-a-template.feature) |
| 213/02 | Question ownership, ID grammar, scenario trace, doctor and continue refusals | [00](stories/02_story_the-map-closes-a-question-by-a-decision/tasks/00_a-decision-closes-a-question-the-operator-owns.feature), [01](stories/02_story_the-map-closes-a-question-by-a-decision/tasks/01_a-decision-counts-only-when-it-resolves.feature), [02](stories/02_story_the-map-closes-a-question-by-a-decision/tasks/02_a-decided-example-is-carried-and-is-not-a-persons-claim.feature), [03](stories/02_story_the-map-closes-a-question-by-a-decision/tasks/03_every-map-reads-as-it-did-and-off-is-today.feature) |
| 213/03 | Installed discovery, mock and cascade rules in the runtime renderings, including practice-off behaviour | [00](stories/03_story_refine-decides-and-asks-only-when-blocked/tasks/00_refine-takes-the-flag-and-settles-every-question-itself.feature), [01](stories/03_story_refine-decides-and-asks-only-when-blocked/tasks/01_the-maps-questions-close-by-a-recorded-decision.feature), [02](stories/03_story_refine-decides-and-asks-only-when-blocked/tasks/02_a-cascade-stops-once-only-for-what-blocks-it.feature), [03](stories/03_story_refine-decides-and-asks-only-when-blocked/tasks/03_the-mock-approval-is-a-recorded-decision.feature), [04](stories/03_story_refine-decides-and-asks-only-when-blocked/tasks/04_every-rendering-carries-it.feature) |
| 213/04 | Saved declaration, retry and resume, worker launch compatibility and rejection on repair | [00](stories/04_story_the-loop-carries-autonomous-to-every-phase/tasks/00_the-loop-records-the-choice-and-a-resume-inherits-it.feature), [01](stories/04_story_the-loop-carries-autonomous-to-every-phase/tasks/01_every-phase-is-told-on-every-drive.feature), [02](stories/04_story_the-loop-carries-autonomous-to-every-phase/tasks/02_an-autonomous-session-stops-only-when-completely-blocked.feature), [03](stories/04_story_the-loop-carries-autonomous-to-every-phase/tasks/03_without-the-flag-nothing-changes.feature) |
| 213/05 | Installed continue and verify rules, wrapper argv and the independent live story accepted beside an outstanding sign-off | [00](stories/05_story_continue-and-verify-decide-and-stop-only-the-blocked-item/tasks/00_continue-settles-its-calls-and-sets-aside-only-a-blocked-story.feature), [01](stories/05_story_continue-and-verify-decide-and-stop-only-the-blocked-item/tasks/01_verify-runs-everything-but-uat.feature), [02](stories/05_story_continue-and-verify-decide-and-stop-only-the-blocked-item/tasks/02_aof-autonomous-passes-the-flag.feature) |
| 213/06 | Sequential and parallel parking, dependency reporting, one final stop, same-run resume and ordinary loop behaviour | [00](stories/06_story_a-uat-parks-only-its-own-item/tasks/00_a-uat-parks-only-its-own-item-under-the-flag.feature), [01](stories/06_story_a-uat-parks-only-its-own-item/tasks/01_a-blocked-question-parks-its-item-too.feature), [02](stories/06_story_a-uat-parks-only-its-own-item/tasks/02_the-loop-ends-once-and-a-resume-picks-up.feature) |

### Live result

The independent print story reached `done` and the tone story stayed `in-review`. The loop exited once. Its final report was `session-needs-input` at `00/01`, with producer `driver:needs-input` and an `aof work answer` command for approving or declining the tone. The durable verify run was `20261129T234243464Z-0000`. This fails the sign-off-only case in ADR-006 §3 and §5. The automated sibling-parking fixtures passed, including the separate case with an actual unanswered policy question.

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | Live autonomous verify turned its only outstanding human sign-off into a session question. The final stop omitted the required UAT count and offered an answer command. | defect | high | Milestone acceptance blocker. Reproduce the interaction between the worker instruction and deferred verification. | Developer, 213/07 task 00 | closed 2026-11-30 |
| F-02 | FF-12706 reports the direct archive-flag read in `packages/design-system/src/commands.mjs`. The same check failed on the exported parent `ad7baf41` before the milestone changes. | defect | high | Pre-existing repository regression. Preserve the milestone 212 archived-target refusal while reconciling its read with the archive boundary. | Design-system and work-discovery owners | closed 2026-11-30 |

### Repair checks on 2026-11-30

F-02 is closed. The mock-target command now uses work discovery’s shared live-row predicate. The regression fixture stores an archived numbered milestone whose record still says `not-started` and checks that the command refuses it as archived. The mock-target suite and archive-boundary control FF-12706 passed in run `20261130T095517490Z-e0357e13109f-21411`.

For F-01, the same run passed 78 cases across seven suites. The CLI test drives a real loop against a fixture provider that reads the worker instruction from its launch arguments. A sign-off alone produced one `uat-gate` stop with a count of one and a settled run with no asks. The mixed case kept the separate policy question answerable on the original run. FF-21301 through FF-21304 also passed a separate four-case check.

The repaired live Claude run exercised the installed phases against a fresh repository. Refine run `20261130T095545725Z-0000` closed policy Q1 using the specified greeting and its executable test, then recorded **Later** for the incomplete mock export. The print story reached `done`. Tone verify run `20261130T100101124Z-0000` settled with outcome `done` and `asks: []`. The tone story stayed `in-review` and the milestone stayed `in-progress`. The loop reported one stop, `uat-gate` at `00/01`, with `uat: 1`, `humanSignoff=required` and no answer command. This closes F-01 and verifies both 213/07 task 00 and the milestone manual scenario.

Story 213/07 moved from review to done on 2026-11-30 after scoped validate returned zero findings and doctor returned zero errors. Its build run was `20261130T095209419Z-0000`. [Both scenarios](stories/07_story_preserve-deferred-uat-in-autonomous-verify/tasks/00_defer-signoff-without-opening-a-session-question.feature) are covered.

## Whole-tree regression

The detached gate for snapshot `077d9718081d7470571669ffb98cb8ee1ba770e5` was last observed running four shards after midnight on 2026-11-30. At 09:48 London time its process, temporary checkout and report were absent. No milestone regression row or resumable result was found. That attempt produced no verdict.

The first repaired candidate exposed a stale workspace-runtime audit stamp on the loop module. Review confirmed that its only child-process call still runs Git with the same arguments, bounded timeout and environment. Its expression digest matched the audited call. After refreshing the module fingerprint, the workspace scanner passed across 931 files. The clean replacement candidate `1f592442ae77ec70697546bca007a477c612b2c3` includes that audit update and the accepted 213/07 story. Its checkout also contains the built UI needed by board integration tests.

The sweep on `1f592442` identified four test inventories that needed correction. The follow-up retained each control and exercised its full suite.

| Control | Corrected expectation | Focused cases passed |
|---|---|---:|
| FF-5905 | The doctor’s module list includes the read-only decision-register lane from ADR-002. | 16 |
| FF-19802 | All seven runtime-scoped design-system fragments from 198 and 212 are identified by fragment ID and target. The render comparisons still exercise each runtime. | 9 |
| Verification template | The source and installed milestone template lists include `DECISIONS.md`. | 25 |
| FF-11904 | Three test-directory ceilings match their measured counts of 70, 27 and 68. Each retains zero allowance. | 10 |

The gate recorded a red verdict on the earlier candidate after isolated retries. Its ten reproducible failures were in the four suites above. The remaining 19 first-pass cases passed in isolation. The confirming gate ran against the corrected inventories.

## Accept decision

**Declined on 2026-11-29.** The original seven stories passed their scoped checks. The live cross-story acceptance scenario failed at its final stop. Finding F-01 was opened and routed to 213/07.

**Accepted on 2026-11-30.** All eight stories reached `done`, both findings are closed, and the live cross-story scenario passed. The whole-tree gate on `ba4e7ce4d0ffc8421ad07469b815a9c5affb507a` recorded green at 12:04 UTC after 55.4 minutes with four workers. Six cases passed only on isolated retry. Every unit finished. The 149 changed source, test and configuration files matched the certified checkout byte for byte. The normal `aof work status 213 done` transition succeeded against that row. [Regression record](REGRESSION.md)
