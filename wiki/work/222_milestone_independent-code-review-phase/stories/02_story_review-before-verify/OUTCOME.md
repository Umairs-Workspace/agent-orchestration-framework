# 222/02 · Require a clean independent pass before verify — Outcome

## Delivered

### A loop-built story reaches in-review only through a clean independent pass
With code review on, the loop's ladder (`settleCodeReview` in `packages/work-loop/src/cycle.mjs`) drives a fresh review session once the cheap rungs are clean, and a clean pass, or one with only Important and Nit findings, moves the story `in-progress → in-review` through `work:status` once. Witnessed live on Claude (sonnet) and on Codex (gpt-6.2-astra).

### Reproduced Blockers go back to the maker within the shared review bound
A Blocker verdict is decided by `decideCodeReviewVerdict` → `decideReviewGate`. The decision applies the configured cap, the reproduced-Blocker exception, `MAX_REVIEW_ROUNDS` and the non-decreasing stop, and it is recorded on the review run as `brief.reviewDecision`. An admitted fix re-drives continue warm, and the next pass is a delta over the admitted Blockers. FF-22202 holds that no private cap sits on this path.

### A resumed loop finishes exactly the review or fix still owed
`decideCodeReviewOwed` reads the run records and finishes four cases once, without rebuilding: a pass never started, a stranded reviewer, an admitted fix, or a clean verdict whose status write was lost.

### A continue under loop code review leaves the status move to the loop
A maker session carrying `AOF_LOOP_CODE_REVIEW=1` leaves its story `in-progress`, and `aof work update` installs that handoff into an existing project's Claude, Codex and OpenCode continue copies and the loop record, idempotently.

### A Codex review's launch text fits one native turn
The Codex driver's metadata line names only the directive, so a review's pass, typed diff and installed QA role are sent once and fit the 64 KiB turn input.

### The review pass names the whole change a report must echo
The pass names the change id as both snapshot trees and the `..` between them. A report naming one tree is still stale.

## Assumptions

- **The typed diff stays within its character ceiling** — a diff over `REVIEW_DIFF_CHARS` (24,000 characters) is named rather than typed. A typed diff of multi-byte text at the ceiling, plus the installed role, is the remaining way to approach the Codex byte limit.

## Gaps

### A review of a change with no implementation path
**Status:** open
**Discharge condition:** the loop skips, or the backlog decides it should keep running, a code review whose change touches only the work records (VERIFICATION F-05).
