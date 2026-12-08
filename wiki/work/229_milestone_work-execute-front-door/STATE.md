---
doc: state
---
# 229 · aof work execute assesses the work and runs the plan it chose — State

## Progress

To be broken down.

## Notes & decisions in flight

- 2026-12-08: captured in the backlog by the operator's decision, as the third `work-execute-*`
  milestone. Operator decisions recorded with it:
  - the verb is not `graph`, because a graph is the implementation (first named `execute`, see
    below);
  - there is no slash command for the whole job;
  - the assessment step is `/aof:assess`, which also replaces `aof:loop-diagram`;
  - `aof work loop` stays as the runtime, and an item with no plan runs the default loop;
  - the step vocabulary starts closed;
  - required steps are enforced at the accept gate, so choosing `aof work loop` directly cannot skip
    a security pass the assessment required;
  - `aof:continue` becomes `aof:build`, and `aof:autonomous` is deleted, not migrated;
  - backwards compatibility is not needed, except that old run records must still be read correctly.
- 2026-12-08: the renames were folded into the milestones they belong to, rather than kept as a
  separate milestone (operator's decision). The controls family rename went to
  `work-execute-controls-run-in-the-loop`.
- 2026-12-08: the verb is `aof work start`, not `aof work execute` (operator's decision). With it come:
  - `aof work stop` and `aof work resume`, replacing `aof work loop`'s `--stop`/`--resume` switches;
  - the convention that low-level run-record commands are `aof work run-*`;
  - today's `aof work resume` folding into `aof work run-retry`.

  The slug keeps its `work-execute-` prefix: it is a grouping label, not the verb.

## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
