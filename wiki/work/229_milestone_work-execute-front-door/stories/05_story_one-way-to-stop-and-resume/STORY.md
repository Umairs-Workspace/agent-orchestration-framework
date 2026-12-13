---
type: story
number: 05
slug: one-way-to-stop-and-resume
title: "One way to stop and one way to resume"
parent: 229
status: in-review
owner: product-owner
created: 2026-12-11
updated: 2026-12-13
schema: 1
aofVersion: 0.1.0
adrs: [ADR-006]
depends: [04]
reads: [wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-006-work-has-one-lifecycle-family-start-stop-and-resume-the-loop-keeps-only-what-runs-one-item, packages/work-loop/src/stop-request.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/commands/start.mjs, packages/work-loop/src/range-plan.mjs, packages/execution/src/run-transitions.mjs, packages/contracts/src/loop-bounds.mjs]
files: [packages/work-loop/src/commands/stop.mjs, packages/work-loop/src/commands/resume.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands.mjs, packages/work-loop/src/stop.mjs, packages/work-loop/src/argv.mjs, packages/mesh/src/declarations.mjs, packages/work/src/commands/resume.mjs, packages/work/src/commands/run-retry.mjs, packages/work/src/commands/questions.mjs, packages/work/src/commands/run-complete.mjs, packages/work/src/commands.mjs, packages/messaging/src/notify.mjs, packages/execution/src/runs.mjs, packages/core/src/application/bindings/commands/resume.mjs, packages/core/src/application/bindings/commands/run-retry.mjs, packages/core/src/application/bindings/commands/stop.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/cli.mjs, packages/acd/assets/commands/continue.md, packages/acd/assets/v2/commands/continue.md, packages/acd/assets/commands/repair.md, packages/acd/assets/commands/manual.md, packages/acd/assets/commands/questions.md, packages/acd/assets/commands/autonomous.md, packages/learning/assets/commands/teach.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/manifest.json, .claude/commands/aof/continue.md, .claude/commands/aof/repair.md, .claude/commands/aof/manual.md, .claude/commands/aof/questions.md, .claude/commands/aof/autonomous.md, .opencode/commands/aof/continue.md, .opencode/commands/aof/repair.md, .opencode/commands/aof/manual.md, .opencode/commands/aof/questions.md, .opencode/commands/aof/autonomous.md, .agents/skills/aof-continue/procedure.md, .agents/skills/aof-repair/procedure.md, .agents/skills/aof-manual/procedure.md, .codex/aof/workflows/workflow-contract.md, .aof/aof.lock.json, packages/work/test/reentry.test.mjs, packages/work/test/run-commands.test.mjs, test/loop/loop-command-resume.test.mjs, test/loop/loop-command-stops.test.mjs, test/loop/work-loop-declarations.test.mjs, test/loop/unattended-launch-envelope.test.mjs, test/mesh/identity/mesh-status-declarations.test.mjs, test/support/runtime-loop/fixture.mjs, test/arch/loop/acd-lifecycle-verbs-own-stop-and-resume.test.mjs, test/arch/loop/acd-loop-stop-request-single-home.test.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs, test/arch/loop/index.mjs, test/fixtures/application/command-inventory.json, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/golden/baselines/, test/notify/notify-channels.test.mjs, docs/acd.md, README.md, .agents/skills/aof-autonomous/SKILL.md, .agents/skills/aof-autonomous/agents/openai.yaml, .agents/skills/aof-manual/SKILL.md, .agents/skills/aof-manual/agents/openai.yaml, .agents/skills/aof-questions/SKILL.md, .agents/skills/aof-questions/agents/openai.yaml, .agents/skills/aof-repair/SKILL.md, .agents/skills/aof-repair/agents/openai.yaml, .claude/commands/aof/teach.md]
---
# 05 · One way to stop and one way to resume

## User story

As an operator who has started work and needs to pause it or pick it back up,
I want `aof work stop` and `aof work resume` to stop and resume whatever I started, an item or a
range, and `aof work run-retry` to be the one command that re-creates a failed run,
so that I no longer choose between three spellings of "resume" (a loop switch, a work verb and a
run verb) that do different things.

## Tasks

- [x] [00 · aof work stop drains, then cancels](tasks/00_aof-work-stop-drains-then-cancels.feature)
- [x] [01 · aof work resume picks up whatever was started](tasks/01_aof-work-resume-picks-up-whatever-was-started.feature)
- [x] [02 · The loop keeps only what runs one item](tasks/02_the-loop-keeps-only-what-runs-one-item.feature)
- [x] [03 · run-retry is the one run-lineage command](tasks/03_run-retry-is-the-one-run-lineage-command.feature)

## Notes

- The code moves and its logic does not (ADR-006 §5): `stopLoop`, `handOffLoop` and the
  `--resume` path keep their behaviour behind new verbs. The supervisor's resume and start requests
  on disk keep their shape. Only the argv it relaunches with changes.
- Today's `aof work resume` has two faces, "two faces, one authority" (`resume.mjs:21`). Both fold
  into `run-retry`: with no ref it is the sweep, and with a ref it re-creates the lineage.
- The SPEC names the callers to move in the same change: `continue.md` (v1 and v2), `repair.md`,
  `manual.md`, `teach.md`, the Codex workflows, and the hand-off text in `questions.mjs`. The text
  in `ask.mjs` is comments only, as measured at refine.
- `continue.md` is renamed by 06. This story edits it under its current name.
