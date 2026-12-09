---
doc: retrospective
---
# 227/00 · Retrospective

## R1 · Build the verification CLI in the checkout under test

**Kind:** mistake · **Area:** process · **Stage:** verify · **Owner:** qa · **Raised by:** verifier · **Promoted to:** none

**What happened:** The verification harness initially reused a CLI bundle built in the removed implementation worktree. It still resolved assets there. Building the CLI in the merged checkout and using the test runner’s fresh-run option produced a green record for all 136 selected cases.

**Lesson:** Build the test CLI in the checkout being verified and force a fresh run after correcting the harness.

**Refs:** AOF test records `20261209T075020073Z-305d36c2f508-20111` and `20261209T075255715Z-305d36c2f508-23818`.
