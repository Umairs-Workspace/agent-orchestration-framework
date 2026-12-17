---
doc: decisions
---
# Decisions

## D1 · Which lessons should leave a recall block?

- **Stage:** refine
- **Settles:** 235/00 Q1
- **Decision:** Suppress a reviewed rule only while both runtime outputs match. Check verified tests against their approved targets. Restore eligibility on missing proof and keep explicit queries intact.
- **Evidence:** SPEC.md#scope and 235/ADR-001
- **Why:** As an operator I want to trace a recurrence to the broken link so I can repair the existing guardrail.
- **Taken:** run 20261217T075314078Z-0000

## D2 · What counts as prevention?

- **Stage:** refine
- **Settles:** 235/01 Q1
- **Decision:** Freeze a reviewed pair and criteria before execution. Compare the same inputs with and without the change. Observe both test cases or two independent decisions per case and arm on each runtime. Preserve failed attempts and cost.
- **Evidence:** SPEC.md#scope and 235/ADR-002
- **Why:** As an operator I want paired observations so I can distinguish catches and false alarms from delivery alone.
- **Taken:** run 20261217T075314078Z-0000

## D3 · Who may replace an approved rule?

- **Stage:** refine
- **Settles:** 235/02 Q1
- **Decision:** Keep each comparison linked to the tested revision. Require a direct operator decision for narrowing, retirement and rollback. Change generated files through apply and executable files through normal project review.
- **Evidence:** SPEC.md#scope and 235/ADR-003
- **Why:** As an operator I want the full history when I narrow or withdraw a rule so I can recover an earlier decision.
- **Taken:** run 20261217T075314078Z-0000
