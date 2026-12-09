---
doc: retrospective
---
# 227/01 · Retrospective

## R1 · A diagnostic change invalidated an existing source audit

**Kind:** mistake · **Area:** process · **Stage:** verify · **Owner:** architect · **Raised by:** verifier · **Promoted to:** none

**What happened:** The helper diagnostic changed the containing file’s digest. Its two child-process expressions had identical arguments and expression hashes, but their stored source hashes still identified the previous revision.

**Lesson:** When editing an audited source file, compare the recorded expressions and arguments against the diff, then run the boundary detector and its owning cases.

**Refs:** 227/F-01 and 199/F-03.
