# 239/06 · Interrupted-run recovery — Outcome

## Delivered

### Interrupted-run recovery
An atomic inventory and validated checkpoints retain completed work and identify unfinished positions for a matching resume.

## Assumptions

- **Runner reporting** — Position recovery requires the checkpoint-aware runner. Older reports provide at most file-level recovery.
