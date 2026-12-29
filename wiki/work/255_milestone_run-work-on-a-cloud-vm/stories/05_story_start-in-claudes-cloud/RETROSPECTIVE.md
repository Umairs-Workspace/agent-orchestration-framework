---
doc: retrospective
created: 2026-12-29
updated: 2026-12-29
---
# 255/05 · Retrospective

## R1 · Tell an unattended session what would make it wait

**Kind:** mistake · **Area:** process (agent instructions) · **Stage:** build · **Owner:** developer · **Raised by:** verify

**What happened:** The first real session called two tools that ask for consent and waited two hours. Its message said that nobody was watching, and not which tools ask.

**Why:** The tests check what the message says. A stand-in `claude` never asks for consent, so none of them could meet the question.

**Lesson:** Before an unattended run is called working, do one real run with nobody answering, and name the tools that wait for a person in its instructions.

**Refs:** m255/F-37.

## R2 · A check that stops at its first failure hides the rest

**Kind:** near-miss · **Area:** process (testing) · **Stage:** build · **Owner:** developer · **Raised by:** build

**What happened:** The import check was known to be red for another package. Behind that failure the cloud package had been failing as well since it was built.

**Why:** The check ends at the first package it refuses, and "already red" was taken for "red for that reason only".

**Lesson:** When a suite is already red, run its check for your own part alone before calling the failure someone else's.

**Refs:** STATE.md of 255, feedback of 2026-12-28.
