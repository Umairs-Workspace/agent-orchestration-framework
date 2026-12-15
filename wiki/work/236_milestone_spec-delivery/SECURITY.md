---
doc: security
---
# 236 · Trust in delivery evidence

## Assets & trust boundaries

The acceptance decision, its recorded scope, the source of human approval and
the active plan are authoritative. Repository prose, generated summaries and
cached board rows are claims. AOF resolves evidence against the owning records
before changing status. The board displays the result.

## Threats & mitigations (STRIDE)

| # | Threat | Risk | Defended by | Surface | Status |
| --- | --- | --- | --- | --- | --- |
| T1 | Spoofing | An agent observation is presented as a human answer | ADR-003 | @executable | Passed in 236/04 E3 |
| T2 | Tampering | A changed contract inherits an earlier pass | ADR-003 | @executable | Passed in 236/04 E4–E6 |
| T3 | Elevation of privilege | A method change removes an outstanding obligation | ADR-002 | @executable | Passed in 236/03 E4–E6 |
| T4 | Repudiation | A later assumption silently replaces a reviewed choice | ADR-002 | @executable | Passed in 236/01 E4–E6 |
| T5 | Information disclosure | A board summary displays raw operator feedback | ADR-001 | @executable | Passed in 236/02 E4 and E6 |

## Residual risk

Evidence can prove who reported an observation and against which revision. It
cannot establish that a human observed accurately. Retain the independent review
and explicit owner approval wherever the project requires them. Use synthetic
loan records for the demonstration.
