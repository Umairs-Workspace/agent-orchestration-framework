# 219/06 · Board documents — example map

## R1 · A board definition says whether it holds the documents
- E1 · The Linear template declares documents: board. The Azure template declares nothing, so its documents stay in the repository and its 209 replays are unchanged [proposed]
- E2 · A definition declares documents: board but its adapter exports no readDocuments: the definition is refused when it loads, naming the missing export [proposed]

## R2 · Documents, tasks and diagrams have one place each on the board, and nothing else leaves wiki/work
- E3 · Milestone 00 · Ingest: the SPEC.md body becomes the project's overview, and ARCHITECTURE, RESEARCH, DESIGN, SECURITY, REGRESSION, VERIFICATION and STATE become project documents titled by file name [proposed]
- E4 · Story 00/01 · Event feed: the issue description holds the STORY.md body, then EXAMPLES.md under "Example map". OUTCOME.md becomes an issue document [proposed]
- E5 · Task 01_client.feature under 00/01 becomes sub-issue "00/01/01 · <its Feature line>", with its scenarios in one gherkin block in the description. It is Done once its line in STORY.md's Tasks list is ticked, and Todo before that [stated Q3]
- E6 · STORY.md's reads:, files:, slug and created have no Linear field. They travel in a block titled aof at the end of the description, and the pulled STORY.md is byte-identical to the one pushed [proposed]
- E7 · ARCHITECTURE.md embeds diagrams/ADR-002-compare-guard.svg. The SVG is uploaded and the Linear document shows it. The pulled ARCHITECTURE.md links diagrams/ADR-002-compare-guard.svg again [stated Q3]
- E8 · mocks/Integrations.dc.html, mocks/Integrations.png, diagrams/ADR-002-compare-guard.html, runs/, observability/, FEEDBACK.ndjson and .aof-board-key are never pushed, and stay in the item's folder [stated Q3]
- E9 · wiki/work/TESTING.md belongs to no item and is never pushed [stated Q3]

## R3 · A phase pulls the board's changes when it starts and pushes its own when it ends
- E10 · "aof work run-start 00/03" pulls story 00/03's documents, its tasks and its milestone's documents before the session reads them [proposed]
- E11 · "aof work run-complete 00/03" pushes STORY.md and the two .feature files the phase changed, and sends nothing for the unchanged ARCHITECTURE.md [proposed]
- E12 · Refine adds story 00/08 with two tasks. Its issue and two sub-issues are published at the refinement close, and the run's completion pushes their text [proposed]
- E13 · "aof work board pull --check" names each board-held file whose board text differs from the copy in wiki/work, and writes nothing [proposed]
- E14 · The build's test run reads task 01_client.feature from wiki/work, as it does today [proposed]

## R4 · An edit made on Linear is never lost
- E15 · A teammate rewrites the SPEC overview on Linear between two phases. The next run-start pulls it in, and nothing stops [proposed]
- E16 · A teammate adds a paragraph to ARCHITECTURE on Linear while refine edits another section. The push merges both [proposed]
- E17 · Two loop lanes each append a line to STATE.md. Both lines reach the board [proposed]
- E18 · A teammate and refine both rewrite the same paragraph of STORY.md 00/03. That document is not pushed, story 00/03 stops as a document conflict naming STORY.md, and the board's text is kept beside it as STORY.md.board [stated Q2]
- E19 · The operator settles STORY.md by hand and runs "aof work board resync 00/03". The settled text is pushed, the conflict clears and STORY.md.board is removed [stated Q2]

## Questions
- Q1 · business · answered · With no committed work folder, AOF and its agents still need the documents as files to read and edit. May AOF keep a git-ignored copy in wiki/work, pulled from Linear when a phase starts and pushed back when it ends? Answered by the operator on 2026-12-05: committing the working state of wiki/work is fine, as long as it is deleted when the milestone completes.
- Q2 · business · answered · A teammate on Linear and an AOF phase both rewrite the same paragraph of the same document. What happens when the phase pushes? Answered by the operator on 2026-12-05: stop and keep both. That document is not pushed, the item stops as a document conflict naming it, and the operator picks or merges, then pushes.
- Q3 · business · answered · Where do the run records, the feedback log and the mock images live once the work is on the board? Answered by the operator on 2026-12-05: task files and their content go on Linear, and so do the architecture diagrams as SVGs. Mocks, their HTML, observability and AOF's other data and source files stay in wiki/work as they do now.
- Q4 · technical · defaulted ADR-007 · Where does frontmatter with no Linear field go? In a fenced block titled aof at the end of the description or document, removed again on pull.
- Q5 · technical · defaulted ADR-007 · When does AOF pull and push? On the run.started and run.completed reactors, plus "aof work board pull" and "aof work board push" by hand.
- Q6 · technical · defaulted ADR-007 · What if a document is over Linear's size limit? No limit is documented. The live run measures it, and a refused write names the document and stops the push.
- Q7 · technical · defaulted ADR-007 · How are edits to different parts merged? Line by line against the text last pulled or pushed. STATE.md merges as a union, as git does today.
- Q8 · technical · defaulted ADR-007 · Does Linear show an uploaded SVG inline? Unmeasured. The live run records it, and the template pushes the diagram's PNG in its place if it does not.
