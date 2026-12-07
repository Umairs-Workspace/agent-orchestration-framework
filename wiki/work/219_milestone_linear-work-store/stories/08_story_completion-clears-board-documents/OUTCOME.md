# 08 · Completing a milestone leaves no second copy of what Linear holds — Outcome

## Delivered

### Archive clears what the board holds, once it reads back
On a board whose definition declares `documents: board`, `aof work archive <NN>` pushes the accepted milestone's documents, checks that each one and each uploaded diagram reads back from the board, moves the folder under `archive/`, then deletes the board-held files at their archived paths. A document that does not read back, an unreachable board or a latched conflict stops the archive before anything is moved or deleted.

### AOF's own files stay in the archived folder
Mocks, run records, feedback, observability and `.aof-board-key` files stay in `archive/<NN>_…`. Only the files the board holds (ADR-007) are deleted.

### An archived milestone still answers from the board
`find` and `list` answer an archived folder whose record document was cleared from the board item its `.aof-board-key` links to.

### Other boards and file mode archive as before
A board that keeps the documents in the repository still refuses archive with `work-board-archive-local-only`, and file mode archives unchanged.

## Assumptions

- **The move succeeds before the deletes finish** — a failure between the move and the last delete leaves some board-held files in the archived folder. Nothing is lost, but a second copy stays until it is removed.
