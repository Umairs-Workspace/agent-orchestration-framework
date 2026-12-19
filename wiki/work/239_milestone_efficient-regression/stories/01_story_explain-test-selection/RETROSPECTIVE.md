---
doc: retrospective
updated: 2026-12-18
promotionFrom: 1
---
# 239/01 · Retrospective

Reconstructed on 18 December from [the recorded verification](../../VERIFICATION.md) and [story outcome](OUTCOME.md).

## R1 · Separate a history change from code impact

**Kind:** mistake · **Area:** process · **Stage:** verify · **Owner:** developer · **Raised by:** reassessment · **Promoted to:** none

- **What happened:** Adding one guardrail history file to 25 source changes widened a suggestion from 87 to 317 suites.
- **Why:** The history was treated as an unknown input despite no consumer being found.
- **Lesson:** Compare the plan with and without the history file. Keep explicit mappings and genuine importers. Explain any additional suite before running it.
- **Refs:** 239 VERIFICATION.md, CRM selection replay
