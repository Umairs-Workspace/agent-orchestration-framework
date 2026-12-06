---
type: story
number: 09
slug: board-only-migration
title: "software-factory lives on Linear alone"
parent: 219
depends: [03, 06, 07, 08]
status: in-progress
adrs: [ADR-005, ADR-007, ADR-008]
owner: product-owner
created: 2026-12-05
updated: 2026-12-05
schema: 1
aofVersion: 0.1.0
# Refine replaces these empty inline lists. A named document section is path#anchor.
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-005, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-007, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-008, wiki/work/219_milestone_linear-work-store/stories/03_story_linear-conformance/EXAMPLES.md]
files: []
---
# 09 · software-factory lives on Linear alone

## User story

As the operator of software-factory,
I want its work moved onto the VoiceVox board in full, documents, tasks and diagrams included, and
milestone 00 completed the new way once it is accepted,
so that the team works from Linear and no document on disk can go stale beside it.

## Tasks

- [ ] [software-factory's nine published items gain their content without being created twice](tasks/00_publish.feature)
- [ ] [software-factory's documents read back from VoiceVox](tasks/01_read-back.feature)
- [ ] [software-factory's milestone 00 completes the new way, with the operator's yes](tasks/02_complete.feature)

## Notes

- The 9 items published on 2026-12-05 (219/03 E9) gain their content, the software-factory
  initiative and their Repo label; nothing is created twice.
- The folder is deleted only after every document reads back from the board, and with the
  operator's yes at the time.
- Amended at the contract, 2026-12-05 (219/06 Q1, Q3): "removed" now means milestone 00 archived
  through 219/08, which deletes only what Linear holds. Mocks, run records, observability,
  `FEEDBACK.ndjson` and `TESTING.md` stay in wiki/work. Milestone 00 has 3 stories done, 5 in
  review and 1 in progress, so its archive waits on its own acceptance.
- `files:` is empty: this story is the live run, recorded in VERIFICATION. Its changes land in
  software-factory, not in this repo.
