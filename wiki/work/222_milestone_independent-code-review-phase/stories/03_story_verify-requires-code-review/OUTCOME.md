# 222/03 · Verify refuses a story owed a code review — Outcome

## Delivered

### A story owed a code review cannot be accepted without a clean pass for its current change
`aof work status <story> done` refuses `code-review-missing` when settings carry `work.agents.codeReview`, or when the loop run that built the story's current change had code review on, and no clean review is recorded for that change. The refusal names the story, why it is owed, and the remedy: `aof work drive review <story>`, `aof:review <story>`, or the skip.

### A clean pass admits only the change it reviewed
The door binds a review verdict to the story's newest build run. A clean pass for an earlier build is named as stale and admits nothing, and a pass bearing a Blocker never admits.

### A clean hand-run aof:review counts as the code review of an operator-built story
`aof:review` closes clean through `aof work status <ref> in-review --reviewed clean`, which records the verdict on its own run, bound to the story's current change, in the shape the loop's review persists. The door reads it as it reads a loop pass.

### The operator alone can skip code review for one story, with a reason on record
`--skip-code-review "<reason>"` accepts a story that owes a review and writes `- <date> · <reason>` under `## Code review skipped` in its record doc before the move. An empty or blank reason is refused, and on a milestone ref the flag is refused `code-review-skip-scope`, naming the stories that owe a review. Nothing is accepted on either refusal.

### Verify's installed procedures pass the skip through and never take it themselves
Claude, Codex and OpenCode verify procedures pass the operator's skip unchanged, and under `--autonomous` set an owed story aside, leave it `in-review` and report the exact skip command at the end.

## Assumptions

- **No requirement means no refusal** — a story with no `work.agents.codeReview` in settings and no building run with code review on is accepted as before; the milestone door keeps only its every-story-done and regression-gate checks.
