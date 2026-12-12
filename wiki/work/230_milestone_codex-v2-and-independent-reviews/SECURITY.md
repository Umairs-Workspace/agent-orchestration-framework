---
doc: security
---
# 230 · Review evidence and operator authority

## Assets and trust boundaries

AOF makes launch and admission decisions from workspace files, model output and operator
answers. A model can propose a finding. Only the coordinator can settle a report, and only
the operator can authorise an exception. Private source snapshots stay in local Git storage.
Review references cross into a model session on the selected runtime.

## Threats and mitigations

| ID | Threat | Exposure | Defended by | Status |
| --- | --- | --- | --- | --- |
| T1 | Spoofing | A late or substituted report clears another build or item. | ADR-001, ADR-006, FF-23001, FF-23005 | Pending |
| T2 | Tampering | A reviewer changes the decisions under review or deletes the register to escape review. | ADR-003, ADR-006, FF-23003, FF-23005 | Pending |
| T3 | Information disclosure | A general phase brief, transcript pointer or uploaded snapshot discloses unrelated context. | ADR-001, ADR-006, FF-23005 | Pending |
| T4 | Elevation of privilege | Model output, a replayed answer or a generic plan skip is mistaken for operator consent. | ADR-007, FF-23006 | Pending |
| T5 | Denial of service | A malformed report, repeated resume or concurrent child consumes attempts indefinitely. | ADR-004, ADR-007, FF-23007 | Pending |
| T6 | Repudiation | A retained choice appears clean or its reason moves to a different revision. | ADR-003, ADR-007, FF-23003 | Pending |

## Residual risk

A fresh session may inherit writable permissions. A before/after comparison cannot establish
that a file was never read or transiently changed. At manual verification inspect the actual
launch and the report on both runtimes. Use disposable records and synthetic chat markers.
Retain only the evidence needed to check the boundary. Existing local operator and workspace
trust still apply. No claim of a new sandbox or human authentication mechanism is made.
