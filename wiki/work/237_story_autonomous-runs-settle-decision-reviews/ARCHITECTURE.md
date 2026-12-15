# 237 · An autonomous run revises challenged decisions itself — architecture

The design choices are refine decisions in [DECISIONS.md](DECISIONS.md), D1 to D5. D1 supersedes
the operator-only disposition of `return` in m230/ADR-007 and m230/ADR-009 for `--autonomous`
loops only. `keep` and the reasoned skip remain operator-only, and m230/F-16's guard on them is
unchanged.

**Grounding.** The root code graph was built at 2026-12-15T01:35:17Z: 24,421 nodes and 54,322
edges, with no extraction egress. `aof graph impact` puts `commands/loop.mjs` behind its core
binding alone, `commands/lifecycle.mjs` behind `bindings/commands/start.mjs`, and `stop.mjs` behind
`bindings/loop/stop.mjs`. `drive.mjs` imports the coordinator lazily, which the graph does not
see, so that edge was checked in the source. The change stays within the loop shell, the decision
coordinator and its gate in `plan-store.mjs`.

**Recall.** The architecture recall returned m230/ADR-005, ADR-007, m53/ADR-004, m143/ADR-002 and
m213/ADR-005. D1 departs from m230/ADR-007 by superseding it. D4 honours m53/ADR-004: the
declaration rides the brief of a run the loop mints, and there is no new store. D4 also honours
m213/ADR-005, because `autonomous` stays on the declaration. The other two were irrelevant.

## Fitness functions

Declared here. The control lands with its subject, in the registered suite it names. Record its
red probe in VERIFICATION.md before acceptance.

| id | invariant | enforced by (arch-test) | from |
| --- | --- | --- | --- |
| FF-23701 | The coordinator is the only writer of a decision disposition. Its autonomous path writes `return` alone, and `keep` and `skipped` are written only behind the operator guard m230/FF-23006 pins. | `test/arch/loop/acd-loop-ask-single-home.test.mjs` (pending) | D1 |
