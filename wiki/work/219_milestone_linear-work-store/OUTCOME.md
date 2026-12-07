# 219 · A project can keep its work-item tracking in Linear — Outcome

## Delivered

### A project can keep its work in Linear, and the work verbs behave as they do over files
A board definition selects a Linear team. Milestones are projects, stories are issues, tasks are sub-issues, and statuses, work types and dependencies map through `board.yaml`. The accepted work-verb captures replay over a recorded Linear board as they do over files and Azure DevOps (m219/03).

### A board that cannot refuse a stale write is guarded by AOF
On a `compare` board, AOF reads each linked item before writing it, and its next poll judges the write's window. A teammate's edit before or during a write stops the item until `aof work board resync` settles it. A write whose outcome was lost is written again, or stops the item for resync (m219/00, F-12).

### One command connects a project to its board
`aof work board init linear` installs the shipped template, signs the node in as the Linear app, picks the team, prepares the statuses and labels, and adopts items already linked (m219/05). The board verbs are `aof work board init | publish | access | resync | pull | push`.

### The board holds the documents
With `documents: board`, specs, stories, plans, records and task scenarios live on Linear. A run pulls when it starts and pushes when it ends, and a teammate's edit arrives in wiki/work in AOF's own Markdown style. Completing a milestone clears what Linear holds from wiki/work (m219/06, m219/08).

### A product is an initiative, and each repo reads only its own items
Each repo's items carry "Repo/<repo>", and every read asks for that label, so repos sharing a team never meet. A product's projects are filed under its initiative (m219/07).

### An existing stream moves to Linear, and software-factory has
`aof work board publish` publishes a live stream once, in order, through the publication journal (m219/02). software-factory's milestone 00 lives on VoiceVox with its documents and 21 task sub-issues (m219/09). Only control nodes hold a board's credentials (m219/04).

## Assumptions

- **A daemon polls each board workspace.** The guard's second half, catching an edit AOF overwrote, is the daemon's poll. A workspace written to before its first poll, or without a running daemon, gets no such check.

## Gaps

### A completed milestone from Linear alone
- **Status:** open
- **Discharge condition:** 219/09 E6: software-factory's milestone 00 accepted and archived, and the operator's sign-off that the team works from VoiceVox.
software-factory's 00 is still in progress.

### Open gaps of the stories
- **Status:** open
- **Discharge condition:** each story's own OUTCOME gap is discharged.
A teammate's project dependency is not reported by the poll (01, F-11). An edit overwritten before the first poll is never judged, and the preflight leaves out a board workspace that is not registered (03). The bases under `.aof/board-state/` are not ignored, and a renumbered story's sub-issues are renamed only at the next push (06). The push has no dry run (09, F-10). An installed template never receives a fix (05). Init prints nothing while it waits on Linear (F-07).

### The regression gate
- **Status:** open
- **Discharge condition:** a green `aof work regression-gate` row at or after 219's final commit.
Gate run 1 was red on two stale controls, both fixed and green in targeted runs. By the operator's decision, 219 was accepted on `--gate-override` with no second run.
