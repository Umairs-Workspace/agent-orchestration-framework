# 219/06 · Board documents

## Mechanism

One new store module, `board-documents.mjs`, which the board store composes beside publication.
It owns three things.

- **The board-held set.** For an item folder, it decides which files are board-held: Markdown
  documents, task `.feature` files and `diagrams/*.svg`. Everything else is skipped. It hands the
  adapter `{ key, kind, name, text, attachments }`, never a path. The `aof` frontmatter block is
  built and stripped here, so that a pull restores the file byte for byte.
- **Bases and merging.** The text last pulled or pushed for each document is stored beside the
  publication journal (`.aof/board-state/`), keyed by board ID and document name. Push and pull
  are the same three-way step: unchanged on one side copies the other side, and changed on both
  merges line by line (union for `STATE.md`). An overlap latches `work-board-document-conflict`
  through `board-conflicts.mjs`'s existing latch, writes `<file>.board`, and skips that document.
  Under `guard: compare`, the board side is read again just before the write.
- **Tasks as items.** Publication and stream publication add each task as a child of its story,
  with ref `<story ref>/<NN>` and status from the story's `## Tasks` tick. The journal links it.
  The snapshot leaves task links out of `items`.

The `run.started` and `run.completed` reactors in `effects.mjs` (registered in core's effects
table, locus `checkout`) call pull and push for the run's item, its ancestors and its descendants.
They do nothing unless the definition declares `documents: board`. `aof work board pull|push
[<ref>] [--check]` call the same functions. `board resync` gains the document case: push the
local text and clear the latch.

The Linear side goes in a new `documents.mjs` in the template, exported through `adapter.mjs`. It
places each document as ADR-007's table says. It uploads each SVG through Linear's file upload and
rewrites the link, and maps the link back on read. The recorded workspace (`linear-board.mjs`)
gains project `content`, issue `description`, documents and uploads.

## Verification step

`test/work/board-documents.test.mjs` drives the verbs and the run reactors over the recorded
Linear workspace in a temp project, with `AOF_GLOBAL_HOME` and `HOME` isolated. It pushes a
milestone, mutates the recorded board as a teammate would, and pulls again. Each `@executable`
scenario maps to one case. Then run the golden lanes, which must not change for Azure or alternate,
the store suite, the effects test, the arch controls (FF-21901–21904) and the censuses the two
verbs move. Task 04 is the live push to VoiceVox, run by the operator in a terminal.

## Out of scope

Deleting anything at completion (story 08). The initiative and Repo label (story 07). Pulling
items that someone created on Linear. Images other than diagram SVGs.
