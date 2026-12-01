---
doc: retrospective
promotionFrom: 1
---
# 201/02 · Every recall leaves a record, and the PO asks by title — Retrospective

## R1 · A recall fixture holds a record the assertion could wrongly return

**Kind:** near-miss · **Area:** contract · **Stage:** build · **Owner:** qa · **Raised by:** developer · **Promoted to:** none

- **What happened:** Task 00's "a title recall finds records" indexed three records that share
  words with the title. With only those three, an unscoped recall returns all three whatever the
  query is, so the test would have passed on any query. The test added a fourth record that shares
  no word and asserts the three come first and outrank it.
- **Why:** The example listed the records that should match and none that should not, and the
  ranker returns every survivor in scope.
- **Lesson:** A recall or ranking example carries at least one record the query should not favour,
  and asserts the order against it. Otherwise the scenario tests the fixture, not the query.
- **Refs:** 201/02 task 00; STATE `## Feedback (for retro)`.
