---
doc: state
---
# 228 · The controls aof already built run inside the loop — State

## Progress

To be broken down.

## Notes & decisions in flight

- 2026-12-08: captured in the backlog by the operator's decision, as one of three `work-execute-*`
  milestones. The arc's history is recorded in a discussion of loop engineering against graph
  engineering. The 52–82 "graph engineering" arc built a governance map of aof's own loops, not an
  execution graph, and most of its controls never reached the running loop. This milestone wires
  them in before `work-execute-front-door` builds on them.
- 2026-12-08: the `aof work loops` → `aof work controls` rename was folded in here, so it is not a
  separate milestone (operator's decision). It is a hard rename with no aliases.

## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
