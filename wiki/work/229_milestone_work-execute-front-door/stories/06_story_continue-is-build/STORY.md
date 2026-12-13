---
type: story
number: 06
slug: continue-is-build
title: "aof:continue is aof:build"
parent: 229
status: in-review
owner: product-owner
created: 2026-12-11
updated: 2026-12-13
schema: 1
aofVersion: 0.1.0
adrs: [ADR-007]
depends: [01, 02, 03, 04, 05, 08]
reads: [wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-007-aofcontinue-is-aofbuild-aofautonomous-is-gone-and-old-run-records-read-through-one-translation-table, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-006-rename-the-family-to-aof-work-controls-with-no-aliases-and-let-aof-work-update-move-the-registry, packages/knowledge/src/memory-config.mjs, packages/acd/assets/commands/assess.md, packages/work/src/plan-gate.mjs, packages/work-loop/src/commands/resume.mjs, packages/work-loop/src/commands/start.mjs, packages/work-loop/src/plan-steps.mjs, packages/contracts/src/work-plan.mjs]
files: [packages/contracts/src/legacy-run-values.mjs, packages/contracts/package.json, packages/contracts/src/loop-bounds.mjs, packages/contracts/src/local-config.mjs, packages/execution/src/session-model.mjs, packages/execution/src/runtime-selection.mjs, packages/execution/src/session-driver.mjs, packages/execution/src/runs.mjs, packages/execution/src/run-transitions.mjs, packages/work/src/phase-brief.mjs, packages/work/src/commands/continue.mjs, packages/work/src/commands.mjs, packages/work/src/observe.mjs, packages/work/src/commands/item-status.mjs, packages/work/src/commands/run-status.mjs, packages/work-loop/src/, packages/work-graph/src/record.mjs, packages/mesh/src/assignment-directive.mjs, packages/mesh/src/park-resume.mjs, packages/mesh/src/presence.mjs, packages/knowledge/src/memory/episodic-indexing.mjs, packages/core/src/application/, packages/core/src/work/update.mjs, packages/core/src/cli.mjs, schemas/aof.schema.json, packages/acd/assets/, packages/integration-hyperagent/assets/, packages/learning/assets/, packages/design-system/assets/, apps/ui/src/board/action.mjs, apps/ui/src/board/action.d.mts, apps/ui/test/, .claude/commands/aof/, .opencode/commands/aof/, .agents/skills/, .codex/aof/workflows/workflow-contract.md, .aof/guides/, .aof/aof.config.json, .aof/aof.lock.json, .aof/aof.apply-journal.json, docs/acd.md, README.md, test/, packages/work/test/, packages/work-loop/test/, packages/execution/test/, packages/mesh/test/, packages/core/test/, test/arch/loop/acd-legacy-run-values-one-home.test.mjs, test/arch/work/acd-renamed-commands-gone.test.mjs]
---
# 06 · aof:continue is aof:build

## User story

As an operator reading aof's commands, flags and config,
I want the step that builds a story to be called `build` everywhere I type or read it, with old run
records still read correctly,
so that the name I see on the plan, `build`, is the name I type, and a run recorded before the
rename resumes and reports as it always did.

## Tasks

- [x] [00 · The step answers to build](tasks/00_the-step-answers-to-build.feature)
- [x] [01 · Config keys and flags name build](tasks/01_config-keys-and-flags-name-build.feature)
- [x] [02 · Old run records read as build](tasks/02_old-run-records-read-as-build.feature)
- [x] [03 · aof work update rewrites the keys and the commands](tasks/03_update-rewrites-the-keys-and-the-commands.feature)

## Notes

- This is a hard rename with no aliases (ADR-007 §1, the operator, 2026-12-08). Measured at refine:
  `aof:continue` appears in 18 asset files, 59 test files and 30 golden files, and `continue` is a
  member of six closed phase sets.
- It lands after every other story, as 228/05 did, so it renames whatever the others added under the
  old word. The broad `files:` entries are deliberate. A rename touches every reader, and an
  over-broad set costs a serialised wave, which this story would take anyway.
- Run records, delivered `.feature` files and archived documents keep `continue` (ADR-007 §5). Only
  the translation table reads them as `build`, and it is not the rename ledger.
- `AOF_LOOP_CODE_REVIEW` and the `--autonomous` flag keep their names. 07 deletes `aof:autonomous`.
