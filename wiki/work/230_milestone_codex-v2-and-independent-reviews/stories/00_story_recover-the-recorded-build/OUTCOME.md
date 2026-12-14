# 230/00 · A direct code review clears the recorded build — Outcome

## Delivered

### Recovering the recorded build for review
`aof work drive review <story>` reviews exactly the change the story's current build sealed, on Claude or Codex and after a restart, and refuses `review-capture-unavailable` once a later edit reaches that build's scope or declared files.

### A fix baseline that inherits only a current scope
A fix build inherits the reviewed scope only when the previous capture is still current at its exact baseline, so an intervening edit cannot fall between two reviews.

### Capture of work-directory source and legacy build names
A capture keeps undeclared source under the work directory, excludes run, status and review records by role, and the legacy `continue` phase passes the same decision check as `build`.

### A bounded, literal diff handoff
A diff too large to type is named by a literal argument array limited to the sealed paths. A sealed path that Git would expand further makes the review unavailable, and no control character, C1 control or line separator reaches the reviewer's terminal.

## Assumptions

- **Git as the change store** — the capture pins its trees under `refs/aof/reviews/`, so the review runs in a checkout that shares those refs.

## Gaps

### Task-level review evidence
- **Status:** open
- **Discharge condition:** backlog `story_task-review-uses-local-evidence` is built (m230/F-34).
A task-level review handoff can still supply its own change and identity, because a task has no story capture to recover.
