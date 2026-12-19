---
doc: decisions
---
# 239 · Decisions

## D1 · When may a suggestion narrow acceptance?

- **Stage:** refine
- **Settles:** Automated selection policy
- **Decision:** Preserve the reviewed inventory and conservative fallback while comparing suggestions with historical failures.
- **Evidence:** SPEC.md#scope
- **Why:** Historical suggestions missed three relevant consumers in 236. A project permitting targeted regression still needs a complete case for its chosen scope.
- **Taken:** run 20261215T234440185Z-0000

## D2 · What counts toward the time target?

- **Stage:** refine
- **Settles:** Measurement window
- **Decision:** Count elapsed time from the first verification request through the decision, including failed attempts and time waiting to retry.
- **Evidence:** SPEC.md#objective
- **Why:** A restart must not hide the cost of a timeout. Report narrower checks and censored comparisons separately.
- **Taken:** run 20261215T234440185Z-0000

## D3 · How is a previous pass linked to a later checkout?

- **Stage:** build
- **Settles:** Input declarations and CI trust
- **Decision:** Treat an omitted input boundary as a whole snapshot. Only explicit disjoint, exact source lists for all planned suites may narrow across snapshots. Require the same runner configuration, runtime, host class and relevant environment. An external CI publisher signs the complete current inventory using a key trusted by the operator outside the repository.
- **Evidence:** stories/04_story_reuse-valid-evidence/tasks/00_reconcile.feature
- **Why:** A path that reaches a test during planning cannot prove what the test did not read. Missing inventory or evidence and a subsequent failure must stay visible at acceptance.
- **Taken:** run 20261215T235247756Z-0001

## D4 · What closes the integrated change?

- **Stage:** verify
- **Settles:** Regression strategy and timing scope
- **Decision:** Use a reviewed 44-suite local plan. Keep the full independent CI shards and production work-stream matrix enabled. Measure a 30-minute verification window here, without replacing the project runner deadline in other repositories.
- **Evidence:** SPEC.md#testing, VERIFICATION.md#coverage-review
- **Why:** From base cf1af4b2, the proposal at the start of verification widened to 1,361 suites for shared files including the workflow, package export, indexes, fixtures and configuration. The proposal cannot tell an added planner export from a dependency change. The review below bounds each changed interface and preserves an independent check for broader effects.
- **Taken:** run 20261216T003724486Z-0003

## D5 · How much extra verification time is acceptable?

- **Stage:** verify
- **Settles:** End-to-end timing tolerance for milestone 239
- **Decision:** Keep the 30-minute target. Allow up to two extra minutes for sign-off and investigate elapsed times over 32 minutes. All required checks must still pass.
- **Evidence:** VERIFICATION.md#time-to-decision
- **Why:** After reviewing the 30m 36s result, the operator explicitly accepted the 36-second overrun and approved a two-minute tolerance. The CLI budget remains unchanged.
- **Taken:** session 01a27674-9414-77c1-870a-235685b94737 2026-12-16T07:39:45Z

## D6 · Test scope during harness work

- **Stage:** verify
- **Settles:** Which tests may run when verifying an approved guardrail
- **Decision:** Replace 231 ADR-001’s whole-project verification step with a fresh named run of the approved check. Retain review, exact revision and registration checks, both example outcomes and execution permission. A broader run requires its own explanation and approval. The isolated replay in 235 continues to compare the prepared examples with and without the control.
- **Evidence:** VERIFICATION.md#crm-selection-replay, commit 069fbaca
- **Why:** The harness record widened the suggested set from 87 to 317 suites even though the source changes were identical. Proof must stay scoped to the operator's selection.
- **Taken:** Operator instruction after the CRM trial on 18 December 2026, implemented in 069fbaca
- **Selection** — Only recognized guardrail, guidance, replay and evaluation histories with no detected consumer are bookkeeping. Preserve explicit mappings, policy and actual consumer edges. Keep unknown files conservative. A history-only diff can have no suggested suites. That supplies no acceptance evidence.
- **Boundary** — The harness procedure governs the assistant’s requests. An independently launched shell command or CI job remains outside that procedure. An unresolved scope or a declined test leaves the corresponding requirement open.
