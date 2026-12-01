---
doc: retrospective
promotionFrom: 1
---
# 201/01 · The pick is a model call a project can see and set — Retrospective

## R1 · A latency bound in a feature is a margin over a measured baseline

**Kind:** near-miss · **Area:** contract · **Stage:** build · **Owner:** qa · **Raised by:** developer · **Promoted to:** none

- **What happened:** Task 01 E5 says a model that cannot answer leaves the lexical block "within 5
  seconds". On this machine, with another project's jobs holding the load average in the hundreds,
  the literal bound read 6 s, most of it the CLI's own start. The test takes the same command with
  the pick off as its baseline and bounds the difference.
- **Why:** The bound was written as a wall-clock constant for the whole command, so it measured the
  machine's load as much as the pick's fallback.
- **Lesson:** Write a time bound in a contract as what the feature adds over a baseline measured in
  the same run. A constant for the whole command fails under load and passes on a fast machine for
  the wrong reason.
- **Refs:** 201/01 task 01 E5; STATE `## Feedback (for retro)`.
