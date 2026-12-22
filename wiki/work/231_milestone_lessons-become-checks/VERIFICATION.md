---
doc: verification
---
# 231 · Verification

## Project trial for milestone 22

**21 December 2026 · Focused verification**

The 239/04 acceptance fixture rejects both a local product edit and a committed change after a green gate. A testing-contract edit also fails. A completion record alone passes. See [the project replay](../239_milestone_efficient-regression/VERIFICATION.md#project-trial-for-milestone-22).

FF-9605 caught a configuration read in the gate decision. The recorded run or reason remains mandatory. A separate content check now runs after admission. All 20 focused gate and architecture cases passed on rerun, including the original failure.

## Project trial for milestone 21

**20 December 2026 · Focused verification**

Workforce 21/F-01 passed story verification before doctor flagged all three controls. The command-level fixture in `test/work/architecture-slice.test.mjs` now detects the `Test` header at refinement, accepts the corrected header with a pending path and leaves an invariant-only register alone. The full gate also refused a missing suite after a narrower manual preview in the 239/04 fixture.

## Project trial for milestone 20

**19 December 2026 · Focused verification**

Lesson 20/R3 repeated the missed checks behind 13/R1. The agent saw a selection of 204 suites and started the gate without running the outstanding tests. The check belongs at the AOF launch boundary because the project runner cannot inspect AOF’s evidence before it starts.

The gate refused the original 05b6174 checkout in an isolated copy with preflight enabled. The selection included conversation-session-arch, skill-loading-arch and chat-test/integration under both configurations. The runner was replaced with a failure sentinel. It was never reached and no REGRESSION.md row appeared. A separate two-suite fixture proved that both current passes release the gate.

The existing 10/R4 approval predates the change to scripts/test-tap.mjs. Its three load checks passed through the current wrapper. The approved runner fingerprint remains stale and requires separate operator review.

## Reassessment

**18 December 2026 · Reopened.** The earlier acceptance below is historical.

The original printing-service trial demonstrated a new check on one checkout convention. It did not test approval of the same reviewed files after Git converted their line endings. In the first adopting project, the stored registration fingerprint matched the CRLF version of the LF checkout.

Compare the reviewed check, registration and lesson as checkout text. Keep the original JSON revision, event digests and concurrent-write checks intact. Missing files, new blank lines, stray carriage returns and substantive edits remain distinct. The historical event test exercises approval, verification and reversion across both forms.

The printing fixture retained approval across line endings and rejected changed content. The permission test also checks that a timeout after a previous pass removes protection and identifies the deadline. The first combined run exposed a 15-second startup timeout in the fixture. Only the fixture now allows 60 seconds.

AOF run `20261218T150335244Z-cba9a7240605-6189` passed all 170 cases across 11 named suites covering 231–235 and 239. This was a fresh focused run. The regression gate and acceptance remain open.

AOF doctor reported no errors. The repository numbering gap and partial dependency coverage remain.

### Workforce checkout trial · 18 December 2026

Workforce run `20261218T165147317Z-915adc3f7982-70246` verified the existing approved 10/R4 revision `97718d38` against 15/FF-07. Only `scripts/gate/busy.test.mjs` ran. Its high-load refusal and legitimate idle case passed. Removing the check from a fresh checkout at `e1c33dd` with memory disabled made inventory report 10/R4 absent and unprotected. Restoring it cleared the warning.

The approved file tests the load calculation. A separate plan-only suite now exercises the entry point. Removing its call to the calculation made the busy case fail while the quiet case passed. The approved revision remains unchanged.

**Before acceptance**

Review the evidence for the two different scopes. The CRM revision remains a separate pending proposal. The Workforce result does not approve it.

## Verification evidence

- 231/00 E1–E3 and E5–E6 — The temporary print project ran the real application command and Node TAP runner. The deferred and declined paths preserved the lesson and project code. A fresh Git clone with memory disabled passed with Oak Library and Birch Library job artwork. Each embedded logo produced exit 1 and the failing case `reject a shared logo`. Reversion restored the original lesson.
- E2, E4 and E5 — The permission suite exercised existing controls, open guidance, approval, drift, incomplete history, skipped and failed runs. The native command and catalog tests passed. The registration suite covers the import and spread of both suites, following the recalled registration failures.
- Graph built at 2026-12-16T07:53:13.044Z with 24,715 nodes, 55,308 edges and no extraction egress. Assembly imports the test binding, which imports the test command. The control reader already serves 25 direct consumers. The new command reuses both through one work package export. The debt query found no entries against the changed command files.

## Independent review

Security review `20261216T081153632Z-0001` found that the fictional operator inherited the parent AOF run. This correctly refused the operator actions and stopped the demonstration. Build `20261216T081754548Z-0002` isolated the fixture environment. All six cases passed with the parent run ID and item directory set. E4 still rejects a driven decision.

The independent follow-up review `20261216T081905556Z-0003` returned clean with no findings. AOF accepted 231/00 against this review. Validation returned no findings. Doctor reported zero errors. The workspace has no configured control runners or rubric report, so the test plan includes explicit registration coverage and the E1–E6 results above.

## Regression scope

The 23 suites in SPEC.md exercise the changed command, its dependencies and its generated outputs. The targeted gate records its receipts in REGRESSION.md. The detached checkout isolates the milestone from concurrent changes to the loop. A workspace audit that failed alongside those changes passed all 11 cases in isolation. A separate dispatch suite passed all 102 cases on an isolated retry after a timing failure.

The supply chain audit and UI build passed in the detached checkout. The Node test runner passed 12 native cases across `application.test.mjs`, `commands.test.mjs`, `testing.test.mjs` and `spec-tests.test.mjs`.

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23101 | `test/arch/work/acd-guardrail-permission.test.mjs` | Green | A process-local Node load hook removed the explicit run permission condition. E4 failed at the missing permission check with “Missing expected rejection.” |

### Inline self-review

Round 1 closed with zero blockers. The ordinary project test command retains story and gate restrictions. Only explicit verification can ask for a fresh run. Input cannot set commands or permissions, and the filesystem checks reject path escapes and ambiguous promotion fields. The evidence binds the exact proposed content, source lesson and test configuration. A reviewer still decides whether the examples capture the incident. History and the promotion pointer use separate file replacements with rollback on write failure.
