# 219/09 · Board-only migration — example map

## R1 · The nine published items gain their content and are never created twice
- E1 · "aof work board publish --dry-run" in software-factory lists the nine linked items to verify, the 21 task sub-issues to create, the initiative and Repo label to add, and each document and diagram to push. It writes nothing [proposed]
- E2 · The real run keeps each of the nine Linear IDs, creates the 21 sub-issues and pushes every document [proposed]
- E3 · A second run creates nothing and changes nothing [proposed]

## R2 · Every document reads back from the board
- E4 · "aof work board pull --check" in software-factory reports no difference between the board and wiki/work [proposed]
- E5 · A teammate edits story 00/02's description on VoiceVox. The next run-start on 00/02 pulls it into STORY.md [proposed]

## R3 · Milestone 00 completes the new way, with the operator's yes
- E6 · Once milestone 00 is accepted, the operator runs "aof work archive 00". Its Markdown documents, tasks and diagrams leave wiki/work, and its mocks, run records and feedback move to archive/ [proposed]
- E7 · Until the operator runs it, nothing is deleted, and the report names milestone 00 as waiting on its own acceptance [proposed]

## Questions
- Q1 · technical · defaulted ADR-007 · How is "every document reads back" proven? "aof work board pull --check" (219/06) before archive, which checks again itself (219/08).
