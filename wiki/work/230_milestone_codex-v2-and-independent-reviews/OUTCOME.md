# 230 · Codex v2 launch checks and independent review of builds and decisions — Outcome

## Delivered

### Codex launches with the settings it validated
A Codex helper starts with the model, effort and v2 assets the launch check validated (230/01).

### A code review of exactly the recorded build
`aof work drive review <story>` reviews the change the story's current build sealed, on either runtime and after a restart, and a plan's `security-review` step is satisfied only by a clean review of that build (230/00).

### Independent review of design decisions
A milestone and its stories share one revision of their decisions (230/02). The plan shows and budgets a decision review with its chosen reviewer (230/03). A fresh Claude or Codex reviewer challenges the decisions from complete, sanitised evidence (230/04). The operator keeps, returns or skips each finding, and the answer survives a stop (230/05).

### Decisions are reviewed before contracts and builds
Refine pauses after Decide while decision review is owed, and every build route refuses until the owner's current decisions are covered, kept or skipped (230/06).

### Delegation inside a story
An orchestrated build can hand independent parts of one story to helpers while the main session owns the records (230/07).

## Assumptions

- **An operator at hand for decision findings** — a decision finding halts even an `--autonomous` run until the operator answers it (m230/F-49).

## Gaps

### Autonomous runs and resumable halts
- **Status:** open
- **Discharge condition:** story 237 (`237_story_autonomous-runs-settle-decision-reviews`) is built.
An autonomous run cannot settle a decision finding, and a halt before the loop's first phase run prints a `resume` that refuses (m230/F-48, m230/F-49).
