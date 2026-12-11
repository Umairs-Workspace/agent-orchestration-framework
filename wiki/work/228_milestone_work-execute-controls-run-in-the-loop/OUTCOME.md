# 228 · The controls aof already built run inside the loop — Outcome

## Delivered

### Every control that applies to an ordinary loop run is on that run's path
A story cannot reach `in-review` or `done` past a fired ratchet leg (m228/00/the-ratchet-on-the-status-verb), cannot be accepted with unsigned `@uat` work, and a milestone cannot be accepted on a red scoped audit (m228/01/the-uat-sign-off-door, m228/01/the-milestone-s-scoped-audit-at-the-accept-door). All three gates live in the status verb, so an interactive session and a loop meet the same refusals.

### The execution record describes the loop that ran
A freshly looped story's `aof work controls record` names `loop:build-to-green`, `loop:review-fix-rereview` and `loop:verify-triage-accept` under `loop:autonomous-cascade` (m228/03/the-execution-record-credits-inner-loops), and a run left parked on an accepted item is closed by the next run-start (m228/02/run-start-sweeps-accepted-items).

### A control that earned nothing is gone
`aof work tune` and `aof work acceptor` are removed on a measured verdict of 0 commit-eligible proposals (m228/04/tune-and-the-acceptor-are-gone).

### The family is `aof work controls`
The governance controls answer under `aof work controls show|map|check|document|record`, with no alias, and the registry lives in `.aof/controls/` (m228/05/the-aof-work-controls-family).

## Assumptions

- **Every acceptance goes through the status verb** — the gates hold only for moves made with `aof work status`; a hand-edited `status:` line meets none of them.

## Gaps

### Stream-wide validate after a deletion
- **Status:** open
- **Discharge condition:** the stream-wide `aof work validate` passes with the files 228/04 deleted still deleted.
The 17 delivered-story citations of deleted tune and acceptor files (m228/04/delivered-stories-cite-the-deleted-files) keep the stream-wide validate red; `aof work validate 228` passes.
