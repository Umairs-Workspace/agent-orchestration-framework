---
doc: retrospective
created: 2026-12-28
updated: 2026-12-28
---
# 255/03 · Retrospective

## R1 · A git command that exits 0 may still have left work out

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** verify

**What happened:** A repository inside the work, a folder git could not open, stashes and Git LFS files were missing from a save that reported success.

**Why:** `git add` exits 0 for the first two, and a tree holds only a pointer to a nested repository or an LFS file. The tests used ordinary files.

**Lesson:** Before calling work saved, list what the tool cannot carry, name each case to the operator, and test each one.

**Refs:** m255/F-07, m255/F-16, m255/F-20, m255/F-30.
