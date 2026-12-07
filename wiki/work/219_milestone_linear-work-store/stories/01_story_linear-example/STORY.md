---
type: story
number: 01
slug: linear-example
title: "A Linear project supplies the mapped reads, guarded writes and its own sign-in"
parent: 219
depends: [00, 04]
status: done
owner: product-owner
created: 2026-12-04
updated: 2026-12-06
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-002, ADR-003, ADR-004]
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-001, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-002, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-003, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-004, wiki/work/219_milestone_linear-work-store/RESEARCH.md, wiki/work/209_milestone_azure-devops-work-store/ARCHITECTURE.md#ADR-004, packages/work/src/store/board-definition.mjs, packages/work/src/store/work-board.schema.json, packages/work/src/commands/board-access.mjs, test/golden/fixtures/work-stream/azure-devops/adapter.mjs, test/golden/fixtures/work-stream/azure-devops/http.mjs, test/golden/fixtures/work-stream/azure-adapter.test-support.mjs, packages/work/src/store/work-item-store.mjs, wiki/work/219_milestone_linear-work-store/stories/04_story_control-only-boards/STORY.md]
files: [test/golden/fixtures/work-stream/linear/board.yaml, test/golden/fixtures/work-stream/linear/adapter.mjs, test/golden/fixtures/work-stream/linear/graphql.mjs, test/golden/fixtures/work-stream/linear/README.md, test/golden/fixtures/work-stream/linear-adapter.test-support.mjs, test/golden/fixtures/work-stream/linear-recordings.json, test/golden/work-stream.test.mjs, test/arch/work/acd-board-provider-boundary.test.mjs, wiki/work/219_milestone_linear-work-store/stories/01_story_linear-example/VERIFICATION.md, wiki/work/219_milestone_linear-work-store/VERIFICATION.md]
---
# 01 · A Linear project supplies the mapped reads, guarded writes and its own sign-in

## User story

As a team lead who plans in Linear, I want a ready-made Linear definition and module that my
project can select, so that AOF drives our team's projects and issues without anyone adding
Linear code to AOF.

## Tasks

- [x] [A control node signs in as the Linear app and names every failure without a secret](tasks/00_app-sign-in.feature)
- [x] [The Linear definition maps the stream onto one team, and the team is checked before any write](tasks/01_team-mapping.feature)
- [x] [Writes use the board key as the Linear ID, and every tracked change advances the revision](tasks/02_reads-and-writes.feature)
- [x] [The change feed reports every tracked change since its cursor, and who made it](tasks/03_change-feed.feature)
- [x] [The adapter's assumptions are measured on a live workspace, and Linear stays out of shared code](tasks/04_live-evidence-and-boundary.feature)
- [x] [The change feed reads relations with the arguments Linear accepts](tasks/05_relations-feed-linear-accepts.feature) (F-04, `@bug`)
- [x] [A read by ID asks Linear for as many rows as it names](tasks/06_reads-priced-by-page.feature) (F-05, `@bug`)
- [x] [An update whose outcome was lost is written again, or stops the item for resync](tasks/07_lost-update-written-again.feature) (F-12, `@bug`)

## Notes

Own the example in ADR-003 and ADR-004: the mapping and its validation against the team's states,
statuses and labels; full and by-ID reads; the change feed with `foreign`; writes that use the
board key as the Linear ID; `dryRun`; the access probe; and the client-credentials sign-in with
its three named failures. Only control nodes hold the credentials (Q1, Q6), so the definition
declares `access: control` (219/04). The sign-in is exercised against recorded GraphQL replies. No secret
or token appears in a recording, an error or a log.

Before the adapter relies on A1–A5 (RESEARCH, "Evidence still owed"), record them in this story's
VERIFICATION against an operator-designated Linear workspace and OAuth app. Set the definition's
`poll.intervalMs` from A3. Extend FF-21901 in the existing provider-boundary control, and record
its red probe.

The operator supplies the workspace, the app and its client-credentials toggle. Setting up a
team's missing workflow states or project statuses is an administrator's action. The README names
the setup and does not perform it.
