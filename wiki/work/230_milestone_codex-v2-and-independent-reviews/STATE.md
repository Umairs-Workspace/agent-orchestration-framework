---
doc: state
---
# 230 · Codex v2 launch checks and independent review of builds and decisions — State

## Progress

2026-12-13 — Refined [07](stories/07_story_delegate-within-a-story/STORY.md) under
ADR-008. Three tasks cover story ownership, choosing independent work and verifying
helper results. The eight proposed examples raised no open business questions.
Stories 00–06 remain in review. AOF created 07's first execution plan at intake
with judgement pending. Next run `$aof-assess 230/07`, then `$aof-build 230/07`.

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

- 2026-12-11 — The company-portal coupling in ai-workforce-platform passed every existing
  AOF gate. The operator chose a configurable, independent review of the decisions themselves.
  Adding a rule after each mistake would only catch cases already seen. As with code review
  in 222, the operator can select a stronger model.
- 2026-12-11 — The operator placed this work after 229 so it uses the new command names
  and adds `decision-review` to the plan vocabulary.
- 2026-12-11 — Expanded 230 after assessing 227. Direct review returned a clean report
  without the recorded build ID. Codex rejected an alias that rendering had already dropped,
  and three phases passed preflight without the shared contract. The guide also needs to distinguish
  installed helper pins from observed launcher support. Milestones 222 and 227 remain closed.
- 2026-12-11 — Assessment found that 229's reassessment at refine close comes after contract
  authoring. Schedule decision review at the earlier pause. The existing answer command targets
  the latest question on a ref, so queue findings and present one at a time. The portal example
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

2026-12-12 — **Inline self-review** covered the seven story boundaries, ADR references,
dependencies and control ownership. The [verification register](VERIFICATION.md) records
the checks each story owes. FF-23003 and FF-23007 share a test file still to be created.

- [ ] `@executable` suite green
- [x] Fitness functions green
- [ ] `@manual` signed off

All seven controls rejected their negative examples and passed against the unchanged
implementation. [Verification](VERIFICATION.md) records the mutations and failures.
Run the milestone regression gate, the six manual scenarios in 00, 01, 04 and 06,
and the two 07 launch comparisons during verification. Scripted sessions tested review
ordering, recovery and handoff.
The portal replay, unseen comparison and live runtime sessions still need evidence.
