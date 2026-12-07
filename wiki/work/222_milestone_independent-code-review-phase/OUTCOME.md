# 222 · The loop runs an independent code review after continue, on either runtime, with its own model — Outcome

## Delivered

### An opted-in story's path to acceptance runs through a fresh reviewer, end to end
With `work.agents.codeReview` set, or `--model code-review=<model>[:<effort>]` on a loop run, a loop-built story goes build → independent review in a session that did not build it → (on a Blocker) a fix by the maker and a delta review → in-review → `done`. `done` is refused until a clean pass is recorded for the story's current change. The steps are m222/00/code-review-is-a-pinned-phase-of-the-loop-s-execution-plan, m222/01/the-review-drive-runs-the-installed-review-procedure-cold-on-either-runtime, m222/02/a-loop-built-story-reaches-in-review-only-through-a-clean-independent-pass and m222/03/a-story-owed-a-code-review-cannot-be-accepted-without-a-clean-pass-for-its-current-change.

### The maker and the reviewer can be different runtimes and models in one loop run
A Claude-built story can be reviewed by Codex, or the other way round, each at its own model and effort. Measured live on 2026-12-07: a Claude opus maker with a Claude sonnet reviewer (E12), and with a Codex `gpt-6.2-astra` reviewer (E13). Each found a seeded Blocker, got one fix admitted, passed a clean delta review and then moved the story to in-review.

## Assumptions

- **Opt-in** — with no `work.agents.codeReview` and no `code-review` model on the run, the loop builds and hands to verify exactly as before 222.
- **Reviewer runtime installed** — the review drive needs its runtime's installed review procedure and an authenticated CLI. A missing asset is refused before any session starts.

## Gaps

### A review of a change with no implementation path
- **Status:** open
- **Discharge condition:** the loop skips, or the operator accepts paying for, a review pass whose change holds only work-record files.
A maker that writes no code and answers `done` still triggers a paid review of a change holding only work records (F-05, on the backlog). The gap is stated whole in m222/02/a-review-of-a-change-with-no-implementation-path.
