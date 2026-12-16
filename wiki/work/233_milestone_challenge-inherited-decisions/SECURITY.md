---
doc: security
---
# 233 · Decision authority

## Assets & trust boundaries

An agent may report observations. The independent reviewer evaluates submitted material as data. An operator decides which choice to retain or supersede. The project controls its source history and ordinary review of tracked edits.

## Threats & mitigations

| # | Threat | Attack | Defended by | Surface |
| --- | --- | --- | --- | --- |
| T1 | Tampering | A report substitutes a different or ambiguous clause | FF-23301 | fitness |
| T2 | Spoofing | Automation or a stale answer settles a conflict | FF-23302 | fitness |
| T3 | Tampering | An unapproved successor rewrites history or drops other clauses | FF-23303 | fitness |

## Residual risk

AOF checks record identities and reconciliation evidence. The operator assesses whether the observation and the checks support the decision. Evidence references are never executed.
