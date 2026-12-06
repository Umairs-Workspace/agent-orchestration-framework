---
doc: retrospective
promotionFrom: 1
---
# 219/07 · A product spans repos on one Linear workspace without their work mixing — Retrospective

## R1 · A new required filter had no adoption path for what already existed

**Kind:** mistake · **Area:** contract · **Stage:** refine · **Owner:** product owner · **Raised by:** product owner (verify) · **Promoted to:** none

- **What happened:** 07 made every read ask for the Repo label, and nine items on VoiceVox had been published the day before without it. Its scenarios covered a label a teammate removes (E9), and none covered an item that never had one. At the live run, `board publish --dry-run` planned to create all nine again (F-06). 219/09 E1 had assumed they would be verified and labelled.
- **Why:** the contract was written against the recorded workspace, where every seeded item carries the label. The one live workspace was not read before the criteria were set.
- **Lesson:** when a story adds a condition every read or write must meet, write a scenario for the data that already exists without it, and name the verb that adopts it.
- **Refs:** milestone VERIFICATION F-06; ADR-008 amendment 2026-12-06.

## R2 · The link journal was named by values that do not pick the board

**Kind:** mistake · **Area:** architecture · **Stage:** build · **Owner:** architect · **Raised by:** product owner (verify) · **Promoted to:** none

- **What happened:** the journal's file name hashed the whole `board:` block. 07 added two values to that block through init, which moved every workspace's journal to a new, empty file.
- **Why:** 209 hashed the block when every value in it picked the board. 07 added values that only describe it, and nobody re-read how the journal was named.
- **Lesson:** a key derived from a configuration block must name the fields it rests on. Adding a field to the block should never move the key.
- **Refs:** milestone VERIFICATION F-06; `packages/work/src/store/board-links.mjs`.

## R3 · A team's own issues reached the stream as items with no ref

**Kind:** mistake · **Area:** code · **Stage:** verify · **Owner:** developer · **Raised by:** product owner (verify) · **Promoted to:** none

- **What happened:** four issues the VOI team made itself, with no ref, made every work verb in software-factory refuse (F-03). The snapshot added each unlinked row as a stream item keyed by its ref, which was undefined.
- **Why:** 219/01 E8 specified a linked item that lost its ref. An unlinked item that never had one was not specified, and the recorded workspace held none.
- **Lesson:** seed the recorded workspace with the team's own items, not only AOF's, so every lane meets a board that someone else also uses.
- **Refs:** milestone VERIFICATION F-03.
