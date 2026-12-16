---
doc: security
---
# 232 · Project boundaries

## Assets & trust boundaries

Treat corrections, selectors and work descriptions as data. Only a project operator may approve an instruction. Runtime outputs can already contain operator text.

## Threats & mitigations

| # | Threat | Attack | Defended by | Surface |
| --- | --- | --- | --- | --- |
| T1 | Tampering | A draft or changed instruction enters another session | FF-23201 | fitness |
| T2 | Tampering | Rule application replaces operator content | FF-23202 | fitness |
| T3 | Spoofing | An old observation answers a new requirement | FF-23203 | fitness |

## Residual risk

The project controls local history and reviews the meaning of instructions and evidence. A source label cannot establish that the observing party is correct. AOF does not fetch or execute an evidence reference.
