---
doc: retrospective
promotionFrom: 1
---
# 257 · The owner can change what a started story is measured against, and an agent cannot — retrospective

## R1 · A moved pin was tested for where it points, not for what it measures

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

**What happened:** `aof work renumber` moved a story's pin to its new number, but the tree inside still held the old
folder. The reader found nothing there, so the contract read as empty and a build that shrank it was admitted.

**Why:** the renumber test checked only that the new name held the same commit.

**Lesson:** when a record moves to a new name, test what its reader answers afterwards. An empty answer from a gate is
a refusal, never a pass.

**Refs:** 257/F-1, 228/ADR-001

## R2 · A control that was already red hid two new violations

**Kind:** near-miss (pattern) · **Area:** process (test) · **Stage:** verify · **Owner:** developer · **Raised by:** developer · **Promoted to:** none

**What happened:** the directory budget and the work-tree walker control were red before this story. Each gained a new
violation from it, and neither changed colour.

**Why:** the first check compared the names of the failing cases with a clean copy, not what they listed.

**Lesson:** compare what a red control lists with a clean copy of HEAD before calling it old.

**Refs:** 257/FF-11904, 257/FF-12701
