# 219/03 · Linear conformance — example map

## R1 · The accepted 205 captures behave the same over a recorded Linear board as over files
- E1 · Every accepted 205 capture replays through the public CLI against the recorded Linear board with the file lane's output and exit code, and every archive case is refused as local-only [proposed]
- E2 · "aof work status 16 active" is observed on the recorded Linear board as one project for 16, in the status the definition maps active to, and in the repository [proposed]

## R2 · A competing edit stops the workflow whether it lands before or during AOF's write, and resync restores the values
- E3 · The loop drives story 03/01 over the recorded Linear board. A recorded teammate retitles its issue before AOF's next status write. AOF writes nothing, the loop halts board-conflict, and after "aof work resync-board 03/01" the loop resumes [proposed]
- E4 · A recorded teammate moves 03/01's issue to Done between AOF's read and its write. The write lands, the next poll sees the teammate's change and the loop halts board-conflict. Resync restores AOF's values and the loop resumes [proposed]

## R3 · publish-stream behaves the same on the recorded Linear and Azure boards
- E5 · On each recorded board the seed stream's dry run writes nothing. The real run is interrupted after its third create, the rerun finishes with one board item per ref, and a third run creates nothing [proposed]
- E6 · On the recorded Linear board a seed story that depends on a milestone is reported by the dry run and handled as 219/02 decides. On the Azure board the same dependency is published [proposed]

## R4 · Live Linear runs, the daemon's access check and one real migration are recorded with no credential
- E7 · On the operator's Linear workspace: publish, a status change, a refused stale change, a conflict and a resync, each with Linear IDs and revisions, and the measured time from the read before a write to its acknowledgement [proposed]
- E8 · board-access passes for the Linear board in this MacBook's LaunchAgent environment [proposed]
- E9 · The real project the operator names at the live run is migrated to Linear: dry run, run, and a repeat that creates nothing. The record names the project, its item count and every item left off [stated Q1]

## Questions
- Q1 · business · answered · Which real project should be migrated to Linear for the live proof? Its tracking stays on Linear afterwards, because moving a board back to files is out of scope. Answer: the operator names the project at the live run, and the record names it.
- Q2 · technical · defaulted m209/05/Q2 · Which node's daemon environment does the live run exercise? This MacBook, the only node, through its LaunchAgent environment.
- Q3 · technical · defaulted ADR-005 · How is the extra lane kept inside the gate's unit limit? The Linear replay joins work-stream.test.mjs, which already declares independent cases, and the story records the lane's chunk count and wall time from one gate-shaped run (m209/R3).
