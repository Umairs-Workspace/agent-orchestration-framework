---
doc: retrospective
promotionFrom: 1
---
# 231/00 · Retrospective

### R1 · Give a fictional operator a separate project environment

- **Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** independent security reviewer · **Promoted to:** none
- **What happened:** The printing service passed locally but inherited the reviewer's AOF run identity during independent review. Its fictional operator could neither defer nor approve a proposal.
- **Why:** The fixture copied the parent process environment. The command correctly recognised the driven identity and refused the operator decision.
- **Lesson:** Give independent project fixtures their own AOF environment and home. Run operator scenarios from a driven session as well as a direct shell. Keep the refusal test for a real driven caller.
- **Refs:** ADR-001, review run `20261216T081153632Z-0001`, `packages/work/test/guardrails.suite.mjs`
