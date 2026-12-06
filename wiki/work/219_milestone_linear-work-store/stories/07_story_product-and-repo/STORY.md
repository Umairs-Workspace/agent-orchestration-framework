---
type: story
number: 07
slug: product-and-repo
title: "A product spans repos on one Linear workspace without their work mixing"
parent: 219
depends: [01, 05]
status: done
adrs: [ADR-003, ADR-004, ADR-006, ADR-008]
owner: product-owner
created: 2026-12-05
updated: 2026-12-06
schema: 1
aofVersion: 0.1.0
# Refine replaces these empty inline lists. A named document section is path#anchor.
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-003, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-004, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-006, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-008, wiki/work/219_milestone_linear-work-store/RESEARCH.md, packages/work/src/store/board-definition.mjs, packages/work/src/commands/board-init.mjs, packages/work/src/store/board-templates.mjs, packages/work/src/store/board-store.mjs, packages/work/src/store/board-conflicts.mjs]
files: [packages/work/src/commands/board-init.mjs, packages/work/src/store/board-store.mjs, packages/work/src/store/board-links.mjs, packages/work/src/store/board-definition.mjs, packages/work/src/store/work-board.schema.json, schemas/work-board.schema.json, packages/work/assets/boards/linear/board.yaml, packages/work/assets/boards/linear/adapter.mjs, packages/work/assets/boards/linear/graphql.mjs, packages/work/assets/boards/linear/setup.mjs, packages/work/assets/boards/linear/setup.json, packages/work/assets/boards/linear/README.md, test/golden/fixtures/work-stream/linear-board.mjs, test/golden/fixtures/work-stream/linear-recordings.json, test/golden/fixtures/work-stream/linear-adapter.test-support.mjs, test/golden/work-stream.test.mjs, test/work/board-init.test.mjs, test/work/board-repo.test.mjs, test/work/index.mjs, test/arch/work/acd-board-templates-load.test.mjs]
---
# 07 · A product spans repos on one Linear workspace without their work mixing

## User story

As a team whose product is built across several repos,
I want each product to be a Linear initiative holding its projects from every repo, and every item
to name the repo it belongs to,
so that one board shows a product's whole roadmap while each repo's AOF reads and writes only its
own items.

## Tasks

- [x] [Each product is an initiative that holds its projects from every repo](tasks/00_initiative.feature)
- [x] [Every item names its repo](tasks/01_repo-label.feature)
- [x] [Each repo reads and writes only its own items](tasks/02_own-items.feature)
- [x] [software-factory's work sits in its initiative on VoiceVox](tasks/03_live.feature)
- [x] [A team's own issues that carry no ref are not stream items](tasks/04_a-teams-own-issues-are-not-stream-items.feature) (F-03, `@bug`)
- [x] [Naming the repo keeps the workspace's links, and init adopts the items it already links](tasks/05_board-values-keep-links.feature) (F-06, `@bug`)

## Notes

- Linear has no repo concept: only PR linking by issue ID and per-team GitHub Issues sync
  (RESEARCH). An initiative groups projects around a goal and spans teams.
- To build: an initiative per product (named in the repo's board definition); a workspace "Repo"
  label group on every project and issue; each repo's reads filtered by its Repo label, so two
  repos' refs (both start at 00) never mix.
- Initiatives need the `initiative:read`/`initiative:write` scopes, which the app's grant accepts
  (measured 2026-12-05), and Initiatives enabled in the workspace (done by the operator, 2026-12-05).
- Project milestones are not used by AOF: Linear defines them as stages inside one project, and an
  AOF milestone is the project. AOF leaves a team's own project milestones alone.
- 2026-12-05 (contract): two writes in today's adapter would defeat this story and are fixed in it.
  An update sends `labelIds: [<work type>]`, which replaces every label on the item, and a
  dependency write deletes every relation it did not ask for (ADR-008). `TESTING.md` stays in
  wiki/work (219/06 Q3), so the initiative holds no workspace document.
- Built after 06, not beside it: both write the Linear adapter, its GraphQL documents and its
  definition.
