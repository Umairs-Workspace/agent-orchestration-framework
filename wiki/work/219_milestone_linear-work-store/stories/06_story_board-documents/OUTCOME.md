# 06 · The board is the only copy of the work: documents live on Linear — Outcome

## Delivered

### A board definition says whether it holds the documents
`documents: board` in a board definition puts the item documents on the board. Without it they stay in the repository, and nothing about the board's documents runs.

### Each document has one place on Linear
A milestone's SPEC is its project's overview. Its ARCHITECTURE, RESEARCH, DESIGN and VERIFICATION are project documents. A story's user story and examples are its issue's description, and its PLAN is an issue document. Each task is a sub-issue with its scenarios as the description, Done when its box is ticked in either STORY form. Diagrams go up as SVG uploads and show inline in Linear's documents. Mocks, observability and AOF's other data stay in wiki/work.

### A phase pulls when it starts and pushes when it ends
A run's start pulls the board's changes to its item into wiki/work, and its end pushes AOF's own. `aof work board pull [<ref>] [--check]` and `aof work board push [<ref>]` do the same by hand.

### An edit on Linear is never lost
Every push and pull merges three ways against the last synced text. A teammate's edit on Linear arrives in AOF's Markdown style, so wiki/work stays as AOF writes it, though Linear restyles what it stores. An edit on both sides to the same lines stops the item and keeps both texts until `aof work board resync` settles it.

### It works on VoiceVox
software-factory's push created its project documents, story descriptions and 21 task sub-issues, and Linear refused nothing. A document is accepted up to between 200,000 and 400,000 characters.

## Gaps

### The bases are not ignored
- **Status:** open
- **Discharge condition:** a shipped ignore rule covers `.aof/board-state/`, with its own criteria beside stories 08 and 09.
The bases hold each document's text, so a project that commits `.aof/` would commit a second copy of what Linear holds.

### A renumbered story's sub-issues keep their old names until the next push
- **Status:** open
- **Discharge condition:** reindex and renumber rename the task sub-issues of a story they move.
The next push renames them, because it publishes each story's tasks under the story's current ref.
