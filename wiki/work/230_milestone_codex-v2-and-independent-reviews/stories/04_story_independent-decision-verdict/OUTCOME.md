# 230/04 · A fresh reviewer challenges decisions on Claude or Codex — Outcome

## Delivered

### An independent decision reviewer on both runtimes
`aof work drive decision-review <owner>` starts a fresh Claude or Codex session with the installed decision-review lens, the run's identity and the same checkout trust as code review, and records one validated verdict on its own run.

### Complete evidence outside the prompt
The reviewer reads the sanitised objective, the complete current decisions and the registers of earlier items from a private read-only input file, with bounded code excerpts and no links, session fields or original request.

### A protected review subject
A review is incomplete if the reviewer changes any tracked or ignored work record, a run, a configuration file's bytes or permissions, the lens or its input, or if the decisions change while it runs. Only the reviewer's own heartbeat events are allowed.

### Coordinator-only launches and unambiguous reports
Only the coordinator holding the owner lock launches a decision review. Any other drive naming that run is refused before a session starts, a reviewer cannot answer or skip as the operator, and a report with a duplicate field is invalid.

## Assumptions

- **An installed lens** — the reviewer starts only when `aof work init` or `aof work update` has installed the current decision-review workflow.
