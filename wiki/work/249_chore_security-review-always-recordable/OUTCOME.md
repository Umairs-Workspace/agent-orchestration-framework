# 249 · Outcome

## Delivered

### A story's security review can be recorded whatever its build kept
`aof work drive review <story> --lens security --since <commit>` reviews a story whose recorded build has no captured change or a stale one, and acceptance takes a verdict with no blockers for that build. `--since` is still refused while a build is running, when the recorded build names its change, and when nothing has changed since the commit.

### A run started without a phase says so
`aof work run-start` warns when a story's run names no phase, because such a run counts as the story's build and keeps no record of its change.

### Security reviews run at each story's build
The build and start instructions run and record a required security review when the story is built, not at the milestone's acceptance.

## Gaps

### A hand-recorded clean code review names no change
- **Status:** open
- **Discharge condition:** `--reviewed clean` records the id of the change it reviewed, and acceptance counts it.
When code review is required and the build kept its change, acceptance does not count a review recorded with `--reviewed clean`.
