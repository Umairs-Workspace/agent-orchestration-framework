---
type: story
number: 02
slug: the-map-closes-a-question-by-a-decision
title: "The map closes a question by a decision — `decided D<n>` settles a question the operator owns, and the doctor and the build door refuse one that leads nowhere"
parent: 213
depends: [01]
status: done
owner: product-owner
created: 2026-11-29
updated: 2026-11-29
adrs: [ADR-002, ADR-003]
reads:
  - wiki/work/213_milestone_autonomous-mode/SPEC.md
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-002
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-003
  - wiki/work/193_milestone_operator-aware-discovery/ARCHITECTURE.md#ADR-001
  - wiki/work/193_milestone_operator-aware-discovery/ARCHITECTURE.md#ADR-002
  - packages/contracts/src/decision-record.mjs
  - packages/specification-by-example/src/answers.mjs
  - packages/core/src/application/bindings/work/doctor-examples.mjs
  - packages/core/src/application/bindings/commands/continue.mjs
  - packages/work/src/feature-parse.mjs
  - test/support/source-slice.mjs
  - test/support/read-src-files.mjs
  - test/support/cli-spawn.mjs
files:
  - packages/specification-by-example/src/map.mjs
  - packages/specification-by-example/src/doctor-lane.mjs
  - packages/specification-by-example/src/build-door.mjs
  - packages/specification-by-example/src/story-probe.mjs
  - packages/specification-by-example/README.md
  - packages/specification-by-example/test/example-map-parse.suite.mjs
  - packages/specification-by-example/test/example-trace.suite.mjs
  - test/examples/doctor-examples-lane.test.mjs
  - test/examples/continue-door-examples.test.mjs
  - test/arch/examples/acd-example-map-single-home.test.mjs
  - test/arch/examples/acd-examples-off-is-today.test.mjs
  - test/arch/examples/acd-decision-id-parity.test.mjs
  - test/arch/examples/index.mjs
  - test/bundle/yarn-installation.test.mjs
  - test/arch/testing/acd-source-directory-budget.test.mjs
  - wiki/work/213_milestone_autonomous-mode/stories/02_story_the-map-closes-a-question-by-a-decision/EXAMPLES.md
schema: 1
aofVersion: 0.1.0
---
# 213/02 · The map closes a question by a decision

## User story

As **an operator whose autonomous refine settled a business question for me**,
I want **the example map to say which recorded decision closed it, and the gate to accept that
only when the decision exists, is complete and settles that very question**,
so that **a story can be built on a decision I can follow back to its grounds, and never on a
label that points at nothing**.

What lands (ADR-003): `map.mjs` learns the state `decided D<n>` and the provenance
`[decided D<n>]`, keeping zero imports; the probe reads the item's `DECISIONS.md` beside its
research document; the lane reports `example-decision-unanchored`; the build door refuses on it.
FF-21302 holds the map's id and the register's id to one set.

## Tasks

- [x] 00 [a decision closes a question the operator owns](tasks/00_a-decision-closes-a-question-the-operator-owns.feature)
- [x] 01 [a decision counts only when it resolves to a complete entry for that question](tasks/01_a-decision-counts-only-when-it-resolves.feature)
- [x] 02 [a decided example is carried into the contract, and is not a person's claim](tasks/02_a-decided-example-is-carried-and-is-not-a-persons-claim.feature)
- [x] 03 [every map already written reads as it did, and off is still today](tasks/03_every-map-reads-as-it-did-and-off-is-today.feature)

## Notes

- Code only. The template comment and the beat that teach `decided` are 03's.
- `map.mjs` keeps its zero imports (134/02 task 00): it spells the `D<n>` label itself, and
  FF-21302 holds it to the register's spelling.

### Build and review · 2026-11-29

All four tasks passed. In a disposable project, ordinary `aof work continue 7/2` accepted a
complete decision settling the cited question and refused missing, duplicate, incomplete and
wrong-question entries. All 15 focused CLI cases passed after the scenario correction. The earlier
14-suite run passed all 333 cases. Validation returned no findings. Doctor reported zero errors
and four warnings. Solo structural, behavioural and craft review found no blockers.

## Accept decision

**Accepted on 2026-11-29.** The real continue door and doctor agreed for a valid decision, an absent or duplicate entry, a wrong question token and missing evidence. Recorded acceptance runs `20261129T233600550Z-7093d0c204f7-33661`. Scoped validation returned no findings. Doctor reported zero errors and all declared controls resolved.
