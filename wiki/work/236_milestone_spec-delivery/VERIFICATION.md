---
doc: verification
updated: 2026-12-15
---
# 236 · Spec delivery verification

## Fitness functions

On 2026-12-15 a disposable Node process changed one source read at a time.
Each control rejected the change. Restoring the original reader and rerunning
the same control passed in each case. The fourth control also mutates a disposable copy of the index reader
in memory and checks that the assertion rejects it.

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23601 | `test/arch/work/acd-delivery-resolution.test.mjs` | passed | Inserted a project delivery read in readiness. The control reported “work/src/readiness must read recorded delivery independently of the project default”. |
| FF-23602 | `test/arch/loop/acd-delivery-unit.test.mjs` | passed | Substituted a story-only scope selector in the scheduler. The missing shared scope call failed the assertion for `work-loop/src/plan-steps`. |
| FF-23604 | `test/arch/memory/acd-lesson-source.test.mjs` | passed | Substituting a direct RETROSPECTIVE read for the owner lookup triggered “index must use the owning lesson source”. |
| FF-23603 | `test/arch/work/acd-spec-acceptance.test.mjs` | passed | Replaced the proof request with an early transition. The control reported “missing or out-of-order acceptance step await spec.requireProof(”. |

## Verification evidence

### Board

**Passed** · verifies → 236/02 tasks/01_detail.feature, “A reviewer can navigate the mixed board at each supported width”.

Chromium loaded the production UI with populated and degraded responses supplied
by Playwright at /board. With archived work visible, focus the long export card
and press Enter. Open D1 by keyboard and follow its check. Sync the same open
milestone after changing its method, return to Work items, reopen the card and
retry the failed decision request. At 390, 768 and 1280px, ref 12 stayed selected
through escalation, D1 showed the descending-row check and retry showed zero
decisions. The return link fit above the lanes. The title wrapped without clipping
the method. Document width matched viewport width at each size.

This checks the binding DESIGN checklist with synthetic data. No project server
or approved mock was supplied. The screenshot review was inline. The drawing
is still a proposal. No independent design or human acceptance is claimed.

### Filtered CSV

**Passed** · verifies → 236/06 tasks/01_matched-walkthrough.feature E4 and E5.

Invoke `walkExport(runtime, { spec })` in `test/support/work/spec-delivery.mjs` for
Claude Code then Codex, spec then scenarios, against the same project fixture.
Each disposable Git repository ran the same JavaScript test with visible IDs 19
and 7 and hidden ID 12. Each first export yielded 7 then 19. The whole-project
test failed. Spec reported missing proof on direct close. Scenario delivery held
the open story. Record the correction, read D1, reassess, remove the second sort
and repeat. Each export then yielded 19 then 7, with a green gate and successful
acceptance. A new Node process queried only the saved index and found R1 once
from the expected document. Spec also exercised a subsequent scenario milestone
and checked its predecessor's human documents byte for byte.

| Installed runtime | Method | Total ms | Failed gate ms | Passing gate ms | Outside gates ms | Corrections | Missed defects | Tokens |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Claude Code | spec | 6316 | 2054 | 2454 | 1808 | 1 | 0 of 1 | unavailable, scripted |
| Claude Code | acceptance-criteria | 4704 | 837 | 2716 | 1151 | 1 | 0 of 1 | unavailable, scripted |
| Codex | spec | 8016 | 2636 | 2620 | 2760 | 1 | 0 of 1 | unavailable, scripted |
| Codex | acceptance-criteria | 5537 | 931 | 3260 | 1346 | 1 | 0 of 1 | unavailable, scripted |

Each replay used two recorded build and two recorded verify runs, one simulated
operator correction and one rework cycle. There were zero live provider sessions.
Model, reasoning effort, human time and attributable tokens are unavailable
because the harness supplied provider results. Timing starts before project
initialisation and ends at acceptance, excluding recall and follow-up creation.
It includes both serial gates. These are single local measurements under variable
load. The spec route generated per-result evidence while the scenario route
exercised a nested story. Neither provider cost nor savings can be inferred.

## Findings

| id | Observed | Type | Resolution |
| --- | --- | --- | --- |
| F-01 | At phone width the board return link wrapped alongside a long title. | Usability | Closed in 236/04. All three widths were rechecked with keyboard navigation. |
| F-02 | A standalone phase label would not bind a build to the assessed revision. | Workflow | Closed in 236/06. Both installed prompt versions now direct unassigned sessions to start or resume the loop. |
| F-03 | The first SPEC scaffold example used prose that the result parser rejects. | Workflow | Closed in 236/06. Creation commands and the installed template now use stable IDs and explicit verifier rows. |
| F-04 | FF-16004 measured 781 modules for work find 160 against 773. The registry reaches verification and loop machinery during read-only lookup. | Blocker | Closed in 236/04. Deferred imports restored the 773-module ceiling. Related to 230/F-07 with different imports. |
| F-05 | Exact lookup after renumbering included the recorded method and decision summary, absent from the old snapshot. | Blocker | Closed in 236/02. Regenerated the baselines and passed 20 affected comparisons. No matching earlier finding. |
| F-06 | Spec publication repeated lifecycle checks, headings and evidence paths. | Blocker | Closed in 236/04. Shared lifecycle, record and plan helpers passed the acceptance checks. No duplicate found. |
| F-07 | Prompt hashes and command inventory lagged the delivered workflow. | Blocker | Closed in 236/06. Regenerated the manifest, installed hashes and descriptors. Reapplied checks from 57/F-57-M-3, 172/F-172-05 and 222/F-07. |
| F-08 | Board detail read freshness directly and changed the pinned UI inventory. | Blocker | Closed in 236/02. The component follows item changes. Rechecked the pin as in 127/F-14 and repeated the board walkthrough. |
| F-09 | The lesson reader repeated publication parsing and the lock PID pattern resembled a work item. | Blocker | Closed in 236/05 and 04. The shared reader rejects mismatched receipts. The lock recognises its own tokens. Applied 127/F-04 on enumeration. |

## Scenario traceability

Each row covers both tasks, including their example rows. The board and CSV
manual checks are recorded above. No scenario requests human UAT.

| Story | Executable checks |
| --- | --- |
| 00 | `work-init-config`, `work-insert-top-level-places`, `work-promote-mints-the-number`, native validation and FF-23601 cover defaults, alias, overrides, invalid values, unchanged legacy records and promotion. |
| 01 | `work-decisions` and native doctor and validation cover incomplete decisions, supersession, attribution and changed revisions. |
| 02 | Native `read` and `board-delivery`, `board-api` and `work-archive-is-a-move` cover legacy, live, archived and unavailable records, retry and same-reference updates. |
| 03 | Native readiness, `work-assess`, `work-start`, `work-stop-resume`, `loop-runs-the-plan`, `loop-runs-the-new-steps` and FF-23602 cover direct scheduling, holds, escalation, review and preserved obligations. |
| 04 | `accept-plan-gate`, native `spec-evidence`, `spec-tests`, `spec-close` and FF-23603 cover identity, approval, stale evidence, publication and recovery. |
| 05 | `outcome-index-any-item`, memory vocabulary and accounting, native doctor and FF-23604 cover source selection, citations, duplicate ingestion, quality and recurrence. |
| 06 | `roundtrip-loop-proof` exercises E1–E3 and `bundle-runtime-variants` updates both runtimes from version 1 to 2 and back with both delivery methods present. The work-init golden comparison covers their installed files. |

## Review

Inline structural, behavioural, craft and security review covered the shared
resolution and scope helpers, human-answer authority, proof freshness, receipt
recovery, privacy of decision summaries, conditional lessons and preservation
of scenario delivery. Review of the rendered instructions caught F-02 and F-03.
The project has no separate decision-review requirement for this milestone.
No independent reviewer verdict or operator waiver is claimed.

## Verification results

On 2026-12-15 run `20261215T192021365Z-7859b9b8dc17-50933` passed 573 registered
cases across 27 suites including all four milestone fitness functions. The
additional insertion, promotion and archive run passed 276 cases. Native
`node --test` passed 70 across the seven work suites and board delivery.
The production UI build passed with a chunk-size warning. These results are
scoped checks. The original full run expired at 120 minutes on bd6d8f5a.
It left no complete runner report. That run is not a pass.

### Targeted regression

The operator requested scoped acceptance after review of the interrupted
run. Both delivery methods were exercised in disposable Git projects. Each
refused missing results, accepted a verified suite, rejected changed source
and closed after restoration. No full suite was invoked by either
targeted gate. The native acceptance, record, doctor and board checks
passed 74 cases. The workspace boundary scan reported zero findings.

The executable obligations are listed in SPEC.md. The targeted gate records
the content and contributing run identifiers in REGRESSION.md. Supplemental
evidence includes the board walkthrough, CSV replay, earlier stream cases,
20 affected golden comparisons and 11 copied-package checks. The selection
excludes unrelated integration and platform lanes. It gives no verdict on
the entire repository.

The run data and closed findings yielded lessons for 02, 03, 04 and 06.
The other three stories supplied no distinct new lesson. Their delivery
records are in their respective OUTCOME files.

### Acceptance record

On 2026-12-15, AOF accepted milestone 236 at `f03ba35e` with 768 passes
across all 40 suites listed in [SPEC.md](SPEC.md#testing). The gate checked
the five recorded runs against the same content. The transition to `done`
rechecked the evidence. The audit reran all four controls with zero errors
and one warning about runner registration. No override was used.
[REGRESSION.md](REGRESSION.md) retains both the interrupted whole-tree
attempt and the successful targeted result.

The first CLI run (`20261215T221141007Z-1724ac58f30b-12719`) failed one
case because the detached checkout lacked `apps/ui/dist`. Running
`yarn ui:build` produced the board with a chunk-size warning. Only the
two CLI suites that shared that record were repeated. The other 38 suites
kept their passes. No tracked input changed.

| Coverage | Suites | Passes | Test run |
|---|---:|---:|---|
| Regression gate and records | 7 | 147 | `20261215T215450265Z-1724ac58f30b-54900` |
| Delivery and acceptance | 13 | 300 | `20261215T220947954Z-1724ac58f30b-81117` |
| Board, indexing and memory | 12 | 146 | `20261215T221018193Z-1724ac58f30b-11792` |
| Installed workflows | 6 | 157 | `20261215T221126253Z-1724ac58f30b-12181` |
| CLI entry and assembly | 2 | 18 | `20261215T221248878Z-1724ac58f30b-13326` |

## Validation

Structural validation returned no findings for 236 or its seven stories.
The controls registry reported 33 warnings and zero errors. Manual traceability
uses the suites and evidence above. The scoped audit reran all four controls
with no errors. It could not independently confirm runner registration.
Doctor reported 13 warnings and zero errors. Three concern conditional
retrospectives for clean stories 00, 01 and 05. The rest cover missing
number 122, absent runner and rubric declarations, and incomplete dependency
checks. No control was unresolved.
