---
doc: state
---
# 228 · The controls aof already built run inside the loop — State

## Progress

Broken down into six stories (00–05), 2026-12-09. Contracts are not yet authored.

## Notes & decisions in flight

- 2026-12-08: captured in the backlog by the operator's decision, as one of three `work-execute-*`
  milestones. The arc's history is recorded in a discussion of loop engineering against graph
  engineering. The 52–82 "graph engineering" arc built a governance map of aof's own loops, not an
  execution graph, and most of its controls never reached the running loop. This milestone wires
  them in before `work-execute-front-door` builds on them.
- 2026-12-08: the `aof work loops` → `aof work controls` rename was folded in here, so it is not a
  separate milestone (operator's decision). It is a hard rename with no aliases.
- 2026-12-09 (refine): research measured each SPEC claim (RESEARCH R1–R9). Six ADRs were recorded.
  Refine settled the SPEC's open choices:
  - **Ratchet.** It runs on the move to `in-review`. A shrink is a red build that goes through the
    existing fix round, and past `buildNoProgressRounds` the loop halts as it does today (ADR-001).
  - **Audit.** It gates a milestone's `done`, scoped to the milestone. An error refuses and a
    warning reports (ADR-002).
  - **`@uat`.** It is enforced in the status verb (ADR-002).
  - **Tune.** The keep-or-delete test is fixed before the build (ADR-005).
- 2026-12-09 (refine): `verify → loop:verify-triage-accept` was added to the phase table beside
  build and review (ADR-004 §1). It is the same defect in the same table, and adds no new control.
- 2026-12-09 (refine): the graph was built code-only (24,215 nodes, no egress). The boundaries
  follow `aof graph impact` (RESEARCH, Graph). No diagram was drawn: no ADR here has enough moving
  parts to earn one.

## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
