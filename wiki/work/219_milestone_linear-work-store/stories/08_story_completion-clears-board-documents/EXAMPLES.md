# 219/08 · Completion clears board documents — example map

## R1 · Archive deletes only what reads back from the board
- E1 · Milestone 00 is accepted, and every document, task and diagram reads back identical. "aof work archive 00" pushes, checks, deletes SPEC.md, ARCHITECTURE.md, every STORY.md, EXAMPLES.md and .feature file and diagrams/*.svg, and moves the folder to archive/ [proposed]
- E2 · Story 00/03's STORY.md on Linear differs from wiki/work after the push, because a teammate edited it a moment before. Nothing is deleted or moved, and the report names STORY.md 00/03 [proposed]
- E3 · Linear is unreachable. Nothing is deleted or moved, and archive fails naming the board access fault [proposed]

## R2 · AOF's other files survive completion
- E4 · After E1, archive/00_milestone_ingest/ still holds mocks/, diagrams/*.html, runs/, observability/ and FEEDBACK.ndjson, and no Markdown document [proposed]
- E5 · "aof work list --all" and "aof work find 00" still answer milestone 00 as done, from the board [proposed]

## R3 · Only a board that holds the documents changes
- E6 · An Azure project runs "aof work archive 12". It is refused with work-board-archive-local-only, as today [proposed]
- E7 · A project in file mode archives exactly as today [proposed]

## Questions
- Q1 · technical · defaulted ADR-007 · What counts as "reads back identical"? The text the pull would write equals the file in wiki/work byte for byte, and an uploaded diagram's SHA-256 equals the SVG's.
- Q2 · technical · defaulted ADR-007 · Is a conflicted item archived? No. An item with a latched conflict is refused until it is resynced.
