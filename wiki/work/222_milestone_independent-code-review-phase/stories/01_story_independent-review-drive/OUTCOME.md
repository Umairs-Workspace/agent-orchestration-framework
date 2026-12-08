# 222/01 · Review a story in a fresh Claude or Codex session — Outcome

## Delivered

### The review drive runs the installed review procedure cold on either runtime
`aof work drive review` starts a fresh session on the review phase's own runtime, model and effort — Claude through the PTY driver, Codex through a new app-server thread per pass — typed with a `## REVIEW PASS` block naming the story, build run, change and review run, carrying no `--autonomous`, no advisor and no maker or earlier reviewer conversation.

### The review sees exactly the build's change
The change handed to the reviewer is captured between two `treeKey` snapshots around the build, so it includes the build's untracked files and excludes changes that existed before it; a delta pass also carries the fix delta and the prior Blockers.

### A review's verdict comes only from its validated report
`packages/work-loop/src/review-result.mjs` validates the report against its own pass (story, build, change, severities, Blocker evidence) and `runs.recordReviewResult` puts it on the review run's `brief.reviewResult`; a missing, malformed, mismatched or stale report, or a reviewer that edited outside `.aof/` or the work dir, is an incomplete review with no clean verdict.

### The installed review procedure reports and never fixes
Every rendered `aof:review` (Claude, OpenCode, Codex) moves no status and starts no continue in a loop-owned pass, hands an operator's findings back to them, moves a clean whole operator-built story to `in-review`, and refuses a milestone ref; the drive refuses a milestone ref before minting a run.

## Assumptions

- **Unsupported models fail before a paid session** — the review plan checks installed runtime assets, then the runtime's model capabilities, before any thread or run starts.
