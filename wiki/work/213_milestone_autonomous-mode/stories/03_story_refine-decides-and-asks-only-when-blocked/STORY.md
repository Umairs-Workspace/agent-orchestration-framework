---
type: story
number: 03
slug: refine-decides-and-asks-only-when-blocked
title: "Refine decides, and asks only when blocked — `/aof:refine --autonomous` settles every question from the record, the chat and research, records each decision, and stops once for what truly blocks it"
parent: 213
depends: [00, 02]
status: done
owner: product-owner
created: 2026-11-29
updated: 2026-11-29
adrs: [ADR-002, ADR-003, ADR-004, ADR-007]
reads:
  - wiki/work/213_milestone_autonomous-mode/SPEC.md
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-002
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-003
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-004
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-007
  - wiki/work/193_milestone_operator-aware-discovery/ARCHITECTURE.md#ADR-004
  - wiki/work/193_milestone_operator-aware-discovery/ARCHITECTURE.md#ADR-006
  - wiki/work/198_milestone_design-system/ARCHITECTURE.md#ADR-002
  - packages/acd/assets/templates/milestone/DECISIONS.md
  - packages/contracts/src/decision-record.mjs
  - packages/specification-by-example/src/map.mjs
  - packages/specification-by-example/assets/bundle.json
  - packages/design-system/assets/bundle.json
  - packages/design-system/src/commands.mjs
  - packages/integration-hyperagent/assets/bundle.json
  - packages/core/test/bundle-runtime-variants.suite.mjs
  - packages/core/test/codex-native-assets.suite.mjs
  - test/golden/golden-harness.test.mjs
files:
  - .agents/skills/aof-refine/SKILL.md
  - .agents/skills/aof-refine/agents/openai.yaml
  - .agents/skills/aof-refine/procedure.md
  - .aof/templates/work/story/PLAN.md
  - .aof/templates/work/story/STORY.md
  - .codex/aof/workflows/workflow-contract.md
  - packages/acd/assets/commands/refine.md
  - packages/acd/assets/variants/codex/workflow.md
  - packages/acd/assets/templates/story/EXAMPLES.md
  - packages/acd/assets/manifest.json
  - packages/specification-by-example/assets/fragments/discovery/refine.md
  - packages/specification-by-example/assets/fragments/discovery/refine.codex.md
  - packages/specification-by-example/assets/fragments/operator-aware/refine.md
  - packages/specification-by-example/assets/fragments/operator-aware/refine.codex.md
  - packages/specification-by-example/assets/templates/operator-aware/EXAMPLES.md
  - packages/specification-by-example/test/discovery-fragments.suite.mjs
  - packages/specification-by-example/test/operator-aware-beat.suite.mjs
  - packages/design-system/assets/fragments/design-system/refine.md
  - packages/design-system/test/practice.suite.mjs
  - packages/integration-hyperagent/assets/skills/aof-refine/SKILL.md
  - packages/integration-hyperagent/test/hyperagent.suite.mjs
  - test/examples/refine-discovery-beat.test.mjs
  - test/arch/examples/acd-examples-off-is-today.test.mjs
  - test/bundle/refine-autonomous-prose.test.mjs
  - test/bundle/index.mjs
  - test/golden/baselines/work-init/
  - test/golden/baselines/work-update/
  - test/golden/baselines/project-init/
  - .claude/commands/aof/refine.md
  - .opencode/commands/aof/refine.md
  - .agents/skills/aof-refine/
  - .codex/aof/workflows/
  - .aof/templates/work/story/EXAMPLES.md
  - .aof/aof.lock.json
  - .aof/aof.apply-journal.json
schema: 1
aofVersion: 0.1.0
---
# 213/03 · Refine decides, and asks only when blocked

## User story

As **an operator who starts `/aof:refine --autonomous` and walks away**,
I want **refine to settle every question it would have asked me (the example map's business and
policy questions, an expert-level domain question, the mock approval) from the project's record,
our chat and research, writing each decision down with its evidence**,
so that **I come back to a fully refined item with an audit trail of what was decided for me, and
the only things waiting for me are the ones refine genuinely could not settle**.

What lands (ADR-004 for refine, ADR-007): the refine command parses `--autonomous` and states the
rule once (the three sources, `DECISIONS.md`, completely blocked, a block stops only its story);
the practice's discovery fragments close a map question by `decided D<n>` under the flag; `--all`
drops its end-of-run review; the design-system fragment decides the approval; the two
`EXAMPLES.md` templates teach `decided`. Claude, Codex and the Hyperagent skill alike.

## Tasks

- [x] 00 [refine takes the flag and settles every question itself](tasks/00_refine-takes-the-flag-and-settles-every-question-itself.feature)
- [x] 01 [the example map's questions close by a recorded decision](tasks/01_the-maps-questions-close-by-a-recorded-decision.feature)
- [x] 02 [a cascade stops once, at the end, only for what blocks it](tasks/02_a-cascade-stops-once-only-for-what-blocks-it.feature)
- [x] 03 [the mock approval is a recorded decision](tasks/03_the-mock-approval-is-a-recorded-decision.feature)
- [x] 04 [every rendering carries it, and without the flag refine is today's](tasks/04_every-rendering-carries-it.feature)

## Notes

- The design-system `mocks.draw` section is shared with `/aof:design-system mocks`, which is out
  of scope: the autonomous approval goes in `refine.records`, so that command's render is unchanged.
- A refine with `--thinking` still stops, with or without `--autonomous`: it is not a question.

### Build and review · 2026-11-29

Refine settled a scratch policy question from its SPEC, recorded D1 and passed doctor. Both declaration and fragment-placement controls passed after the authorised corrections. The recorded run passed 180 cases. Validation returned no findings. Doctor reported zero errors and 3 warnings. Solo structural, behavioural and craft review found no blockers.

## Accept decision

**Accepted on 2026-11-29.** Rendered Claude, Codex and Hyperagent checks passed. The live fixture recorded the greeting policy as D1 and the missing mobile mock as D2, with the source and canvas version cited. Recorded acceptance runs `20261129T233600550Z-7093d0c204f7-33661`. Scoped validation returned no findings. Doctor reported zero errors and all declared controls resolved.
