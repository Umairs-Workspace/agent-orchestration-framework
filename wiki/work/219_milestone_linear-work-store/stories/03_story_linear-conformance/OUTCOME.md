# 03 · The work verbs, the loop and migration are verified against Linear — Outcome

## Delivered

### The work verbs behave over Linear as they do over files
The accepted work-verb captures replay over a recorded Linear board in the golden work-stream lane, beside the file and Azure lanes, and `publish-stream` gives the same result over Linear and Azure.

### The loop stops on a competing edit and resumes after resync
Over a recorded board and live on VoiceVox, a teammate's edit before AOF's write stops the item. An edit AOF's write overwrote is caught by the next poll and stops it too. `aof work board resync` settles either one, and work resumes. A write whose outcome was lost is written again, or stops the item for resync (F-12).

### A real project was migrated to Linear
software-factory's milestone 00, its eight stories and their dependencies were published to VoiceVox, and its documents and 21 task sub-issues followed. The daemons' environment on this MacBook reaches the board: the preflight's board-access probe passes there.

## Gaps

### An edit overwritten before a workspace's first poll is never judged
- **Status:** open
- **Discharge condition:** the feed position is seeded when a workspace first publishes, or a compare-all poll judges every write window, under new criteria.
The first poll has no cursor, so it only sets one. Seen live in E7. A running daemon polls before work starts, so this bites only a workspace written to before its daemon's first poll.

### The preflight probes only registered workspaces
- **Status:** open
- **Discharge condition:** a board workspace this node has worked in, but which is not registered in `~/.aof/mesh/workspaces`, is named by the preflight rather than silently left out.
software-factory selects a Linear board but was not registered on this MacBook, so the restart's preflight had no board workspace to probe. Its probe was run by hand, in the same environment.
