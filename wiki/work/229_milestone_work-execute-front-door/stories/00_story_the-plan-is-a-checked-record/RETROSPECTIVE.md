---
doc: retrospective
promotionFrom: 1
---
# 229/00 · Retrospective

## R1 · Find the censuses a new work command trips before building it

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

- **What happened:** `work:assess`'s `files:` missed six censuses the new command trips: the core bindings
  directory budget, the module-count ceiling (FF-16004), the catalog counts in two suites, the import
  allow-list in `test/bundle/yarn-installation.test.mjs` and FF-5703's literal pin of `controls check`'s exit.
  Each was found red, not read, and two `aof test --failed` chains stopped `test-fix-stopped` on them.
- **Why:** The refine declared the command's own modules and suites, not the counts and pins that measure every
  command.
- **Lesson:** Before contracting a new `work:*` command, list the censuses and literal pins a new command
  trips (the TESTING.md row "A command added to the catalog or the bundle" names them) and declare them in
  `files:`.
- **Refs:** 229 STATE `## Feedback (for retro)` (229/00 · process, twice); `wiki/work/TESTING.md`.
