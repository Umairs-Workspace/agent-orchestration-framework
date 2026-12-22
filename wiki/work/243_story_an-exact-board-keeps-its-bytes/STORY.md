---
type: story
number: 243
slug: an-exact-board-keeps-its-bytes
title: "A board that stores exact bytes gets its documents back byte for byte"
status: in-progress
owner: product-owner
created: 2026-12-22
updated: 2026-12-22
schema: 1
aofVersion: 0.1.0
reads: [packages/work/src/store/board-documents.mjs, packages/work/src/store/board-definition.mjs, packages/work/src/store/work-board.schema.json, packages/work/assets/boards/linear/board.yaml, test/work/board-documents.test.mjs]
files: [packages/work/src/store/board-documents.mjs, packages/work/src/store/board-definition.mjs, packages/work/src/store/work-board.schema.json, schemas/work-board.schema.json, test/work/board-documents.test.mjs]
---
# 243 · A board that stores exact bytes gets its documents back byte for byte

## User story

As **an operator whose board stores the Markdown it is given (software-factory's faber board)**,
I want **a board pull to take that board's text exactly as it stands**,
so that **escapes in Gherkin tables, regexes and Windows paths survive a round trip through the board,
and a second checkout restores the files the first one pushed.**

## Tasks

- [x] `tasks/00_an-exact-board-round-trips-bytes.feature` — A board that declares `markdown: exact` round-trips its documents byte for byte; Linear's restyled behaviour is the default

## Notes

Assimilated (`aof:assimilate-code`, 2026-12-22) from work done on 2026-12-21. Raised by software-factory
milestone 02 as finding F-14: `work board pull` ran `inAofStyle` on every board, and its last rewrite
removes a backslash before Markdown punctuation. On the faber board, which stores exact bytes, 5 of 134
pulled files lost `\|` in table cells, `\.` in a regex and `C:\…` paths. Un-styling is what Linear's
storage needs, so it is now Linear's (the default, `restyled`) and an exact board opts out.

## Findings

- **F-01 (important, not blocking) — an exact board must declare itself, and nothing tells it to.**
  `markdown` defaults to `restyled` so existing Linear boards keep working. A board that stores exact
  bytes and does not declare `markdown: exact` still loses its escapes, and nothing (doctor, `board
  access`, the pull itself) suggests the key. software-factory's faber board had not adopted it when
  this story was accepted.
