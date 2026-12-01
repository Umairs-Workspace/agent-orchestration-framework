---
type: story
number: 05
slug: continue-and-verify-decide-and-stop-only-the-blocked-item
title: "Continue and verify decide, and stop only the blocked item — `--autonomous` settles their judgement calls on the record, verify runs everything but `@uat`, and `/aof:autonomous` passes the flag to its loop"
parent: 213
depends: [01, 03, 04]
status: done
owner: product-owner
created: 2026-11-29
updated: 2026-11-29
adrs: [ADR-002, ADR-004, ADR-005, ADR-007]
reads:
  - wiki/work/213_milestone_autonomous-mode/SPEC.md
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-002
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-004
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-005
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-007
  - wiki/work/archive/20_milestone_autonomous-run-resilience/ARCHITECTURE.md#ADR-008
  - wiki/work/209_milestone_azure-devops-work-store/stories/05_story_board-conformance/RETROSPECTIVE.md
  - packages/acd/assets/commands/refine.md
  - packages/acd/assets/templates/milestone/DECISIONS.md
  - packages/design-system/assets/bundle.json
  - packages/core/test/bundle-runtime-variants.suite.mjs
  - test/golden/golden-harness.test.mjs
  - packages/work-loop/src/commands/loop.mjs
files:
  - .agents/skills/aof-autonomous/SKILL.md
  - .agents/skills/aof-autonomous/agents/openai.yaml
  - .agents/skills/aof-continue/SKILL.md
  - .agents/skills/aof-continue/agents/openai.yaml
  - .agents/skills/aof-continue/procedure.md
  - .agents/skills/aof-verify/SKILL.md
  - .agents/skills/aof-verify/agents/openai.yaml
  - .agents/skills/aof-verify/procedure.md
  - .codex/aof/workflows/workflow-contract.md
  - packages/acd/assets/commands/continue.md
  - packages/acd/assets/commands/verify.md
  - packages/acd/assets/commands/autonomous.md
  - packages/acd/assets/variants/codex/workflow.md
  - packages/acd/assets/manifest.json
  - packages/design-system/assets/fragments/design-system/verify.md
  - packages/design-system/test/practice.suite.mjs
  - test/loop/autonomous-shell-out-prompt.test.mjs
  - test/bundle/continue-verify-autonomous-prose.test.mjs
  - test/bundle/index.mjs
  - test/golden/baselines/work-init/
  - test/golden/baselines/work-update/
  - test/golden/baselines/project-init/
  - .claude/commands/aof/continue.md
  - .claude/commands/aof/verify.md
  - .claude/commands/aof/autonomous.md
  - .opencode/commands/aof/continue.md
  - .opencode/commands/aof/verify.md
  - .opencode/commands/aof/autonomous.md
  - .agents/skills/aof-continue/
  - .agents/skills/aof-verify/
  - .agents/skills/aof-autonomous/
  - .codex/aof/workflows/
  - .aof/aof.lock.json
  - .aof/aof.apply-journal.json
schema: 1
aofVersion: 0.1.0
---
# 213/05 · Continue and verify decide, and stop only the blocked item

## User story

As **an operator who lets an autonomous run build and verify a milestone without me**,
I want **continue and verify to settle their own judgement calls on the record and write each
down, to set aside only the story that is truly blocked and carry on with the rest, and to leave
the `@uat` sign-off, and only that, waiting for me**,
so that **I come back to every story that could be delivered delivered, one named stop for the
human acceptance that is mine by definition, and a record of what was decided along the way**.

What lands (ADR-004 for continue and verify, ADR-005 §6, ADR-007 §4): `--autonomous` in continue
and verify, Claude and Codex; the design-system verify fragment's autonomous branch; and
`/aof:autonomous` running `aof work loop <range> --level L2 --autonomous`.

## Tasks

- [x] 00 [continue settles its judgement calls and sets aside only a blocked story](tasks/00_continue-settles-its-calls-and-sets-aside-only-a-blocked-story.feature)
- [x] 01 [verify runs everything but `@uat`, and `@uat` stops only its own item](tasks/01_verify-runs-everything-but-uat.feature)
- [x] 02 [`/aof:autonomous` passes the flag to its loop](tasks/02_aof-autonomous-passes-the-flag.feature)

## Notes

- The span rule holds under the flag: continue never widens a span the operator typed, so a member
  waiting on a story outside it is a block for that member alone.
- What a loop does with a `@uat` stop is 06's; this story is what one verify session does.

### Build and review · 2026-11-29

Claude, Codex and OpenCode renders carry the decision and scope rules. The wrapper launches the bounded loop with the flag after its optional cap. In a disposable Codex project this session followed the installed verify procedure, ran the executable greeting check and validated both siblings. The CLI recorded the passing story as done, the story awaiting human approval of the greeting tone as in-review, and the milestone as in-progress. The fixture used no human sign-off. The initial run caught two obsolete hint expectations and a baseline read during regeneration. All three passed in the final run. The recorded run passed 1113 cases. Validation returned no findings. Doctor reported zero errors and 3 warnings. Solo structural, behavioural and craft review found no blockers.

## Accept decision

**Accepted on 2026-11-29.** The installed workflow and wrapper checks passed. The live fixture accepted the passing print story and left the tone story in review for its human sign-off. Recorded acceptance runs `20261129T233600550Z-7093d0c204f7-33661`. Scoped validation returned no findings. Doctor reported zero errors and all declared controls resolved.
