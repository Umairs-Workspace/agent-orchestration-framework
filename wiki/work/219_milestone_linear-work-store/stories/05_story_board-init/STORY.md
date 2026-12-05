---
type: story
number: 05
slug: board-init
title: "An operator connects a project to its board with one command"
parent: 219
depends: [00, 02, 04]
status: in-review
owner: product-owner
created: 2026-12-05
updated: 2026-12-05
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-004, ADR-005, ADR-006]
# Refine replaces these empty inline lists. A named document section is path#anchor.
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-001, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-004, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-005, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-006, wiki/work/219_milestone_linear-work-store/stories/01_story_linear-example/EXAMPLES.md, wiki/work/archive/25_milestone_mesh-ui/ARCHITECTURE.md#ADR-001, packages/core/src/asset-base.mjs, packages/work/src/commands/board-access.mjs, packages/work/src/commands/board-publish-stream.mjs, packages/work/src/commands/board-resync.mjs, packages/work/src/store/work-item-store.mjs, test/golden/fixtures/work-stream/azure-adapter.test-support.mjs, test/golden/fixtures/work-stream/linear-adapter.test-support.mjs, test/golden/fixtures/work-stream/linear-board.mjs, test/golden/fixtures/work-stream/board-adapter.mjs]
files: [packages/work/assets/boards/linear/template.yaml, packages/work/assets/boards/linear/board.yaml, packages/work/assets/boards/linear/adapter.mjs, packages/work/assets/boards/linear/graphql.mjs, packages/work/assets/boards/linear/setup.mjs, packages/work/assets/boards/linear/README.md, packages/work/assets/boards/azure-devops/template.yaml, packages/work/assets/boards/azure-devops/board.yaml, packages/work/assets/boards/azure-devops/adapter.mjs, packages/work/assets/boards/azure-devops/README.md, packages/work/package.json, packages/work/src/commands.mjs, packages/work/src/commands/board-init.mjs, packages/work/src/store/board-templates.mjs, packages/work/src/store/board-definition.mjs, packages/work/src/store/board-store.mjs, packages/work/src/store/board-conflicts.mjs, packages/work/src/store/work-board.schema.json, schemas/work-board.schema.json, packages/work-loop/src/cycle.mjs, packages/work-loop/src/wave.mjs, packages/mesh/src/commands/desktop-preflight.mjs, test/golden/fixtures/work-stream/linear, test/golden/fixtures/work-stream/azure-devops, test/golden/fixtures/work-stream/file-adapter.mjs, test/golden/fixtures/work-stream/azure-adapter.test-support.mjs, test/golden/fixtures/work-stream/linear-adapter.test-support.mjs, test/golden/fixtures/work-stream/linear-board.mjs, test/golden/fixtures/work-stream/linear-recordings.json, test/golden/work-stream.test.mjs, packages/work/test/work-item-store.suite.mjs, test/work/board-init.test.mjs, test/work/index.mjs, test/arch/work/acd-board-provider-boundary.test.mjs, test/arch/work/acd-board-templates-load.test.mjs, test/arch/work/acd-board-writes-through-the-journal.test.mjs, test/arch/work/index.mjs, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/surfaces/work-ui-verb-rename.test.mjs, test/command/application-assembly.test.mjs, test/command/command-core-contract.test.mjs, test/fixtures/application/command-inventory.json, packages/core/test/application.test.mjs, test/bundle/yarn-installation.test.mjs, scripts/workspace-runtime-audit.json, packages/work-loop/test/dispatch.test.mjs, test/mesh/desktop/mesh-desktop-preflight-heartbeat.test.mjs, test/mesh/desktop/mesh-desktop-install.test.mjs]
---
# 05 · An operator connects a project to its board with one command

## User story

As an operator adopting a tracker for a project,
I want one command that installs a named board template, signs this node in, picks the team and
prepares the board's statuses and labels,
so that a project can be put on Linear or Azure DevOps without reading the adapter's README,
editing YAML by hand or creating the tracker's statuses and labels one by one.

## Tasks

- [x] [Board templates ship with AOF and are chosen by name](tasks/00_templates.feature)
- [x] [Init installs the template into the project and selects it](tasks/01_install.feature)
- [x] [Init signs this node in through the template's adapter](tasks/02_sign-in.feature)
- [x] [Init picks the team and prepares the board, keeping what exists](tasks/03_team-and-prepare.feature)
- [x] [The board verbs live under one command group](tasks/04_verb-group.feature)
- [x] [Init connects software-factory to the VoiceVox Linear workspace](tasks/05_live.feature)

## Notes

Raised by the operator on 2026-12-05, while migrating software-factory to Linear by hand. That
setup took a browser session, a hand-copied definition and a secret pasted through the chat.

Agreed shape (operator, 2026-12-05):
- `aof work board init <template>` names a shipped template folder (`linear`, `azure-devops`),
  or a path to a team's own. Called with no name, it lists the templates. A per-provider switch
  is rejected because it does not scale: every new tracker would add a switch to shared code.
- The board verbs are grouped under `aof work board`: `init`, `publish` (renamed from the
  uncommitted `publish-stream`), `access` (from `board-access`) and `resync` (from
  `resync-board`). The two shipped names keep working as aliases that name their replacement.
- The Linear and Azure examples move from test fixtures into shipped templates. FF-21901 then
  covers the template folder instead of the fixture.
- The Linear template's type labels use product terms: a "Work type" group with Epic, Story,
  Task, Chore, Research, Acceptance and Prototype, mapped back to AOF's types by the definition.
  Every status and label it needs carries a description.
- `init` adopts statuses, labels and an OAuth app that already exist, and a repeat run changes
  nothing. The hand-made "AOF type" labels in the VoiceVox workspace are removed once "Work type"
  exists (operator, 2026-12-05).
- 2026-12-05 (operator, at the contract): the group keeps the name `aof work board` (Q1), and the
  verb rename stays in this story rather than a 219/06 of its own, despite the map's seven rules.
