---
type: story
number: 05
slug: the-family-is-aof-work-controls
title: "The control family is aof work controls"
parent: 228
status: not-started
owner: product-owner
created: 2026-12-09
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
adrs: [ADR-006]
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-006-rename-the-family-to-aof-work-controls-with-no-aliases-and-let-aof-work-update-move-the-registry, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/RESEARCH.md, .aof/rename-ledger.tsv, packages/work/src/cited-path-resolve.mjs, packages/core/src/work/bundle.mjs]
files: [packages/acd/assets/loops/, packages/acd/assets/controls/, .aof/loops/, .aof/controls/, wiki/work/loops.md, wiki/work/controls.md, packages/work-graph/src/, packages/work-graph/test/, test/arch/loop/, test/loop/, test/golden/baselines/, test/arch/work/acd-controls-family-renamed.test.mjs, .agents/skills/aof-validate/SKILL.md, .aof/aof.lock.json, .aof/frozen-set.jsonc, .claude/commands/aof/validate.md, .claude/settings.json, .gitattributes, .opencode/commands/aof/validate.md, README.md, docs/index.md, packages/acd/assets/bundle.json, packages/acd/assets/commands/validate.md, packages/acd/assets/frozen-set.jsonc, packages/acd/assets/manifest.json, packages/acd/assets/variants/codex/workflow.md, packages/core/README.md, packages/core/src/application/assemble.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/bindings/commands/loop-record.mjs, packages/core/test/application.test.mjs, packages/core/test/frozen-set-compiled.suite.mjs, packages/mesh/src/rekey-file-participants.mjs, packages/work-graph/package.json, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/trigger.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/trigger/declaration.mjs, packages/work-loop/test/trigger-level-ceiling.suite.mjs, packages/work/package.json, packages/work/src/acceptor/criterion.mjs, packages/work/src/audit/controls.mjs, packages/work/src/audit/declared-bounds.mjs, packages/work/src/commands/debt.mjs, packages/work/src/commands/doctor.mjs, packages/work/src/debt.mjs, packages/work/src/doctor/depends.mjs, packages/work/src/doctor/index.mjs, packages/work/src/doctor/lesson-meta.mjs, packages/work/src/doctor/loop-record.mjs, packages/work/src/doctor/memory-effectiveness.mjs, scripts/site/build-site.mjs, test/arch/audit/acd-audit-reports-to-the-owner.test.mjs, test/arch/audit/acd-auditor-taxonomy-additive.test.mjs, test/arch/audit/acd-controls-never-execute.test.mjs, test/arch/audit/acd-observe-snapshots-append-only.test.mjs, test/arch/command/acd-prompt-bounds-name-their-home.test.mjs, test/arch/command/acd-registry-fixture-closed.test.mjs, test/arch/command/acd-registry-framework-owned.test.mjs, test/arch/command/acd-registry-single-home.test.mjs, test/arch/command/index.mjs, test/arch/grade/acd-oracle-is-a-message-not-a-count.test.mjs, test/arch/grade/index.mjs, test/arch/memory/acd-assets-spell-aof-memory.test.mjs, test/arch/mesh/acd-shell-loop-id-is-declared.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/arch/work/acd-advisory-lane-never-gates.test.mjs, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, test/audit/audit-command.test.mjs, test/audit/instrument-staleness.test.mjs, test/bundle/site-build.test.mjs, test/bundle/yarn-installation.test.mjs, test/command/command-core-contract.test.mjs, test/fixtures/application/command-inventory.json, test/fixtures/claude-screens/ready.json, test/fixtures/claude-screens/usage-limit.json, test/golden/fixtures/work-stream/work-stream-read.cases.json, test/golden/work-init.test.mjs, test/golden/work-update.test.mjs, test/grade/acceptor-admissibility.test.mjs, test/memory/anchor-taxonomy.test.mjs, test/planning/tune-command.test.mjs, test/planning/tune-corpus.test.mjs, test/support/l3-gate-fixture.mjs, test/support/loop-document-fixture.mjs, test/support/loop-ready-fixture.mjs, test/support/loop-registry-fixture.mjs, test/support/registry-fixture.mjs, test/surfaces/fleet-scope.test.mjs, test/work/doctor-loop-record-lane.test.mjs, test/work/index.mjs, test/work/lifecycle/work-dispatch-lanes.test.mjs, test/work/pairing-table.test.mjs, test/work/stream/work-this-tree-holds-what-is-live.test.mjs]
---
# 05 · The control family is aof work controls

## User story

As an operator or agent looking for aof's governance controls,
I want them under one discoverable name, `aof work controls`, listed in `aof work`'s help and answering `--help`,
so that I stop confusing them with `aof work loop`, which runs work, and "graph" stays free for how work executes.

## Tasks

To be authored at the Contract stage (`aof:refine 228/05`).

## Notes

- This is a hard rename with no aliases (the operator's decision, in SPEC and STATE). ADR-006 has
  the full table, the command ids, `check` merging `validate` and `groundedness`, and the
  `aof work update` migration rule: generated files move, and a hand-edited file stays and is
  named.
- **This story lands last.** Its `files:` covers nearly every file 00–04 write in the family and its
  registry, so `aof work next` holds it until they are done. It renames whatever they added.
- `files:` was derived by grepping the old names outside the work tree, 190 tracked files
  (RESEARCH R9). The directories whose every file changes are declared whole.
  - *Excluded:* delivered history (`wiki/work/**`, `wiki/planning/**`, run records), which
    keeps the old spellings (ADR-006 §3), and `.aof/refine-157-author.mjs`, a one-off refine
    script.
  - *Included:* the derived `wiki/work/loops.md` → `controls.md`, because it is generated and
    not history.
- 126/R2 applies: the blast radius is everything pinned to where the old names were, not only where
  the new ones land. Run the arch, loop and golden lanes together before review.
- Outsider check (SPEC): `aof work controls --help` works, and `aof work update` moves the
  registry in a consumer repository.
