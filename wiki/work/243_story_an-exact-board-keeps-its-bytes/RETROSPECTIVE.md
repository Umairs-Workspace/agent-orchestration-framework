---
doc: retrospective
promotionFrom: 1
---
# 243 · A board that stores exact bytes gets its documents back byte for byte — retrospective

## R1 · One provider's storage quirk was undone for every board

**Kind:** mistake · **Area:** architecture · **Stage:** build · **Owner:** architect · **Raised by:** product-owner · **Recurs:** none · **Promoted to:** none

**What happened:** 219 F-08 measured how Linear rewrites the Markdown it stores and added
`inAofStyle` to undo it. The function ran on every pull from every board, so a board that stores
exact bytes had escapes removed that the author wrote and the board served correctly.

**Why:** the only `documents: board` adapter in use was Linear's, so its storage behaviour was
written as the general rule, with nothing on the board definition saying which boards it applies to.

**Lesson:** when undoing what a provider does to data, put the behaviour behind a property of that
provider's definition, never in the shared path. A second adapter is the first time the "general"
rule is tested.

**Refs:** software-factory 02 F-14, 219 F-08, `packages/work/src/store/board-documents.mjs` `textOf`

## R2 · A safe default left the reporting board unfixed

**Kind:** process · **Area:** process (delivery) · **Stage:** verify · **Owner:** product-owner · **Raised by:** architect · **Recurs:** none · **Promoted to:** none

**What happened:** `markdown` defaults to `restyled` to keep Linear boards unchanged. The board that
reported the defect therefore keeps losing escapes until its owner adds `markdown: exact`, and
nothing in AOF tells them to.

**Why:** the fix shipped the switch without the discovery and adoption that an opt-in key needs.

**Lesson:** an opt-in key with a silent old default ships with its adoption path in the same change:
a doctor or preflight line that names a board likely to need it, or the reporting project's
definition updated alongside.

**Refs:** `## Findings` F-01
