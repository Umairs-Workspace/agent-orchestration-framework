---
doc: retrospective
created: 2026-12-24
updated: 2026-12-24
---
# 253/01 · Retrospective

## R1 · Match a cited test to the scenario's Given

**Kind:** mistake · **Area:** process (testing) · **Stage:** build · **Owner:** developer · **Raised by:** verify

**What happened:** The story cited a passing file for "A project cannot change where sessions run", but no case in it gave a project a config.

**Why:** The scenarios were written after the build and matched to existing tests by file, not by case.

**Lesson:** When scenarios are written from finished code, name the case that sets up each Given, and add one where none does.

**Refs:** m253/F-02.
