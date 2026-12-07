---
doc: retrospective
promotionFrom: 1
---
# 219/06 · The board is the only copy of the work: documents live on Linear — Retrospective

## R1 · A byte-for-byte round trip was assumed of a rich-text store

**Kind:** mistake · **Area:** architecture · **Stage:** refine · **Owner:** architect · **Raised by:** product owner (live run) · **Promoted to:** none

- **What happened:** ADR-007 and E6 rested on Linear returning the Markdown it was given. Linear stores rich text and writes Markdown in its own style (bullets, ticks, links, escapes, tables). So the first live check named every pushed document as changed, and a pull would have restyled wiki/work (F-08). The fix was a design change: bases keep the board's read-back, and a teammate's edit arrives in AOF's style.
- **Why:** the recorded workspace stored text verbatim, and no live write was read back before the contract was settled.
- **Lesson:** before a design relies on a store returning what it was given, write one real document and read it back.
- **Refs:** milestone VERIFICATION F-08; ARCHITECTURE ADR-007 amendment.

## R2 · Task ticks were read in only one of the two forms the template writes

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** product owner (live run) · **Promoted to:** none

- **What happened:** software-factory's 21 ticked tasks were created in Todo. The tick reader took a Markdown link `(tasks/…feature)`, the form 219's own stories use, and not the code span the STORY template writes (F-09).
- **Why:** the cases were built from this repository's stories, not from the template a consumer's stories come from.
- **Lesson:** a parser of a templated record gets one case per form the shipped template writes, taken from the template itself.
- **Refs:** milestone VERIFICATION F-09; task 05.

## R3 · Declared read and write sets incomplete

**Kind:** mistake (recurring) · **Area:** process · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

- **What happened:** the build read `identity.mjs`, `run-transitions.mjs` and `TESTING.md`, and wrote the file adapter, `board-init.test.mjs`, two reactor-list pins, `board-conflicts.mjs` and `work-item-store.mjs`, outside what the story declared.
- **Why:** the same miss as 219/00, 02, 04 and 05: wrappers of the template and pins of every reactor list reach a new export indirectly.
- **Lesson:** 219/05 R4's lesson, again: search for every wrapper of a changed module and every pin of a list it joins before the sets are declared.
- **Refs:** 219 STATE `## Feedback (for retro)` (219/06 declared sets).
