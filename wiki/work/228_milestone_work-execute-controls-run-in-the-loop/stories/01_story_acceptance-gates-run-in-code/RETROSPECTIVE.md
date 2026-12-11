---
doc: retrospective
promotionFrom: 1
---
# 228/01 · Retrospective

## R1 · A departure from an ADR's rule goes to the operator before the build relies on it

**Kind:** mistake · **Area:** contract · **Stage:** build · **Owner:** developer · **Raised by:** architect · **Promoted to:** none

- **What happened:** ADR-002 §2 says an error-severity audit finding refuses `done`. The build found
  that a repository with no auditor record raises `audit-escalation-undeclared` on every milestone.
  It added an ownership filter: only errors anchored in the milestone's folder refuse. The structural
  and craft lenses both raised it as a Blocker. The filter contradicted E10's own fixture and
  mislabelled an error "repository (not this milestone's)". The operator chose the ADR's rule. The
  fix round then had to plant an auditor record in eight accept fixtures, through a new shared helper.
- **Why:** The build recorded the departure as "an interpretation the review should judge" and built
  on it, instead of asking first.
- **Lesson:** When a build finds that an ADR's rule as written would block real work, it stops and
  puts the choice to the operator with the measurement, before coding around the rule.
- **Refs:** ARCHITECTURE ADR-002 "Amended at build"; 228 STATE (228/01 review round 1).
