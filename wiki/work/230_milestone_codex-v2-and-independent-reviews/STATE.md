---
doc: state
---
# 230 · Codex v2 launch checks and independent review of builds and decisions — State

## Progress

2026-12-12 — Decide and breakdown complete. [Seven stories](SPEC.md#stories) await review.
Each has declared context, write ownership and dependencies. None has a task contract yet.
230 is blocked on [229](../229_milestone_work-execute-front-door/SPEC.md). Check the delivered
plan format, `build` name and lifecycle commands before writing the affected contracts.

## Notes & decisions in flight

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

## Verification

2026-12-12 — **Inline self-review** covered the seven story boundaries, ADR references,
dependencies and control ownership. The [verification register](VERIFICATION.md) records
the checks each story owes. FF-23003 and FF-23007 share a test file still to be created.

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
