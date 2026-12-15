# 237 · Outcome

## Delivered

### Autonomous decision returns
A loop started or resumed with `--autonomous` records each finding of a review it launched as `return`, marked as the run's own, and drives the revising refine with the findings on its instruction; keep and skip remain operator-only.

### One attempt budget across autonomous revisions
Decision reviews of revisions an autonomous return produced count against one budget, and the review that spends the last attempt parks its finding for the operator with the attempts spent named.

### Resumable halts
Every fresh loop start records its declaration as a `loop-start` run before its first act, so `aof work resume <ref>` continues with the original flags after any halt; a start parked on the operator reads as not live.

### A parked finding shown once
A halt prints a parked decision finding once, on labelled lines with both answer commands and `aof work questions`, and every reader shows the same text.

## Gaps

### A start at `--level L1` cannot be resumed
**Status:** open
**Discharge condition:** task 02's L1 row is dropped or restated at refine (m237/F2).
