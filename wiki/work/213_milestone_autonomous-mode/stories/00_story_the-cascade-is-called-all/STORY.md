---
type: story
number: 00
slug: the-cascade-is-called-all
title: "The cascade is called `all` — the internal whole-item field and its two slots take the operator's name, and nothing an operator sees changes"
parent: 213
depends: []
status: done
owner: product-owner
created: 2026-11-29
updated: 2026-11-29
adrs: [ADR-001]
reads:
  - wiki/work/213_milestone_autonomous-mode/SPEC.md
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-001
  - wiki/work/archive/143_milestone_the-loop-starts-from-the-backlog-on-chosen-models/ARCHITECTURE.md#ADR-002
  - wiki/work/200_chore_rename-refine-autonomous-to-all/CHORE.md
  - packages/core/src/application/bindings/loop/cycle.mjs
  - packages/core/src/application/bindings/loop/child-drive.mjs
  - packages/core/src/application/bindings/commands/drive.mjs
  - packages/core/src/application/bindings/commands/loop.mjs
  - test/golden/golden-harness.test.mjs
  - test/support/source-slice.mjs
  - test/support/read-src-files.mjs
files:
  - .agents/skills/aof-refine/SKILL.md
  - .agents/skills/aof-refine/agents/openai.yaml
  - .agents/skills/aof-refine/procedure.md
  - .claude/commands/aof/refine.md
  - .codex/aof/workflows/workflow-contract.md
  - .opencode/commands/aof/refine.md
  - packages/acd/assets/manifest.json
  - packages/work-loop/src/cycle.mjs
  - packages/work-loop/src/commands/drive.mjs
  - packages/work-loop/src/child-drive.mjs
  - packages/work-loop/src/engine.mjs
  - packages/work-loop/src/commands/loop.mjs
  - packages/acd/assets/commands/refine.md
  - packages/acd/assets/variants/codex/workflow.md
  - packages/specification-by-example/assets/bundle.json
  - packages/specification-by-example/assets/fragments/discovery/refine.md
  - packages/specification-by-example/assets/fragments/discovery/refine.codex.md
  - packages/specification-by-example/assets/fragments/operator-aware/refine.md
  - packages/specification-by-example/assets/fragments/operator-aware/refine.codex.md
  - test/arch/practices/acd-off-renders-no-practice-prose.test.mjs
  - test/loop/drive-command-phase-drivers.test.mjs
  - test/loop/loop-command-refusals.test.mjs
  - test/loop/work-loop-phase-map.test.mjs
  - test/arch/loop/acd-loop-cascade-is-all.test.mjs
  - test/arch/loop/index.mjs
  - test/arch/testing/acd-source-directory-budget.test.mjs
schema: 1
aofVersion: 0.1.0
---
# 213/00 · The cascade is called `all`

## User story

As **a maintainer about to give `autonomous` a new meaning**,
I want **every internal name for "refine the whole item" to read `all`, the name the operator
already types**,
so that **one option bag never carries two meanings of `autonomous`, and the flag this milestone
adds cannot be mistaken for the cascade or read from its slot**.

What lands (ADR-001): the field, the lend key, the act key and the argv binding are renamed `all`
in the loop package; the slots `autonomous.milestone` and `output.autonomous` become `all.milestone`
and `output.all` in the command, the Codex variant, the practice's fragments and its manifest.
FF-21301 holds the result.

## Tasks

- [x] 00 [the loop names the cascade `all`](tasks/00_the-loop-names-the-cascade-all.feature)
- [x] 01 [the refine slots are named `all`](tasks/01_the-refine-slots-are-named-all.feature)
- [x] 02 [nothing an operator sees changes](tasks/02_nothing-an-operator-sees-changes.feature)

## Notes

- `isWholeItemCascade`, the `--all` flag, `work.autonomous.*`, `loop:autonomous-cascade` and the
  mesh phase `autonomous` keep their names (SPEC, Out of scope).
- The refusal code `drive-all-refine-only` already carries the new name and does not move.

### Build and review · 2026-11-29

All three tasks passed. The drive retry kept `--all`, the planted old binding failed FF-21301, and the existing init and update goldens matched. Scoped validate returned no findings. Doctor reported zero errors and four advisories. Solo structural, behavioural and craft review found no blockers.

## Accept decision

**Accepted on 2026-11-29.** The CLI rendered `/aof:refine 09 --solo --all` for a disposable empty milestone. The cascade mutation and the off-mode rendering checks passed. Recorded acceptance runs `20261129T233600550Z-7093d0c204f7-33661`, `20261129T233643426Z-7093d0c204f7-43958`. Scoped validation returned no findings. Doctor reported zero errors and all declared controls resolved.
