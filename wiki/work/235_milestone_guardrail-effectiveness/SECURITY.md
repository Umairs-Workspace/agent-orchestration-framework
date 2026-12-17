---
doc: security
---
# 235 · Guardrail effectiveness

## Assets & trust boundaries

The proposal author controls neither the operator's private comparison nor its scoring code. Project documents, paths and replies are data. The operator reviews the baseline and trusts the configured test process. A disposable tree isolates edits but cannot sandbox malicious project code. Operators must omit sensitive material from model inputs.

## Threats & mitigations

| # | Threat | Attack | Defended by | Surface |
| --- | --- | --- | --- | --- |
| T1 | Tampering | Missing evidence silently hides a lesson | FF-23501 | fitness |
| T2 | Disclosure | A proposal changes the benchmark or sends the key to a runtime | FF-23502 | fitness |
| T3 | Elevation | A stale or automated request changes an approval | FF-23503 | fitness |
