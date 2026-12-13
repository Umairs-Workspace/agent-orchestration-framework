---
type: story
number: 07
slug: autonomous-is-gone
title: "aof:autonomous is gone"
parent: 229
status: in-review
owner: product-owner
created: 2026-12-11
updated: 2026-12-13
schema: 1
aofVersion: 0.1.0
adrs: [ADR-007]
depends: [06]
reads: [wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-007-aofcontinue-is-aofbuild-aofautonomous-is-gone-and-old-run-records-read-through-one-translation-table, packages/contracts/src/legacy-run-values.mjs, packages/core/src/work/update.mjs, test/arch/grade/acd-grade-bounded-single-spawn.test.mjs]
files: [packages/acd/assets/commands/autonomous.md, packages/acd/assets/bundle.json, packages/acd/assets/manifest.json, packages/acd/assets/triggers.jsonc, packages/acd/assets/controls/autonomous-cascade.md, packages/acd/assets/controls/autonomous-cascade-watcher.md, packages/acd/assets/controls/plan-cascade.md, packages/acd/assets/controls/plan-cascade-watcher.md, packages/acd/assets/controls/run-resilience.md, packages/acd/assets/controls/speed-thoroughness-autonomy.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/commands/questions.md, packages/contracts/src/legacy-run-values.mjs, packages/contracts/src/loop-bounds.mjs, packages/work-loop/src/phase-loops.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/commands/loop.mjs, packages/work/src/commands/run-retry.mjs, packages/work/src/commands/run-start.mjs, packages/work/src/commands/counters.mjs, packages/work/src/commands/continue.mjs, packages/work/src/doctor/loop-ready.mjs, packages/work-graph/src/registry.mjs, packages/work-graph/src/record.mjs, packages/mesh/src/assignment-directive.mjs, packages/mesh/src/declarations.mjs, packages/core/src/work/update.mjs, schemas/aof.schema.json, .aof/aof.config.json, .aof/controls/, .aof/aof.lock.json, .aof/aof.apply-journal.json, .claude/commands/aof/autonomous.md, .opencode/commands/aof/autonomous.md, .agents/skills/aof-autonomous/, .codex/aof/workflows/workflow-contract.md, wiki/work/controls.md, README.md, docs/acd.md, test/, packages/work/test/, packages/work-loop/test/, packages/mesh/test/, packages/core/test/, test/arch/work/acd-renamed-commands-gone.test.mjs, test/arch/loop/acd-legacy-run-values-one-home.test.mjs, .agents/skills/aof-autonomous/SKILL.md, .agents/skills/aof-autonomous/agents/openai.yaml, .agents/skills/aof-questions/SKILL.md, .agents/skills/aof-questions/agents/openai.yaml, .claude/commands/aof/questions.md, .opencode/commands/aof/questions.md, .aof/controls/autonomous-cascade-watcher.md, .aof/controls/autonomous-cascade.md, .aof/controls/plan-cascade-watcher.md, .aof/controls/plan-cascade.md, .aof/controls/run-resilience.md, .aof/controls/speed-thoroughness-autonomy.md, .aof/triggers.jsonc]
---
# 07 · aof:autonomous is gone

## User story

As an operator who now begins work with `aof work start`,
I want `aof:autonomous` removed, along with the names it left behind, on every runtime and in every
repository the fleet updates,
so that there is one front door to the work, and nothing in the commands, the registry or the
config suggests a second one.

## Tasks

- [x] [00 · aof:autonomous is not installed anywhere](tasks/00_autonomous-is-not-installed-anywhere.feature)
- [x] [01 · The names it left behind are renamed](tasks/01_the-names-it-left-behind-are-renamed.feature)
- [x] [02 · Old records and configs carry over](tasks/02_old-records-and-configs-carry-over.feature)

## Notes

- The operator decided this on 2026-12-08: `aof:autonomous` is deleted, not migrated, because
  `aof work start` replaces it. The `--autonomous` flag is a different thing (it settles decisions
  from evidence) and keeps its name everywhere (ADR-007 §2).
- The new names: `loop:plan-cascade` and its watcher; `work.loop.maxAttempts` (FF-6901 makes
  `work.loop.*` the loop's one home); and the mesh assignment phase `start`, whose loop launch is
  unchanged.
- It extends 06's translation table and its renamed-key table. It adds no third mechanism.
