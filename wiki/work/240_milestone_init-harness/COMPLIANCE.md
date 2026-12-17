---
doc: compliance
---
# 240 · Local conversation data

## Scope

Human and assistant messages may identify people. The project has no declared jurisdiction or certification requirement. This map records the privacy obligations of the agreed workflow. Applicability of external obligations depends on the operator's project.

| Obligation | Evidence | Status |
| --- | --- | --- |
| Limit collection to the selected project and purpose | ADR-002, FF-24002 | Passed with synthetic logs on 17 December 2026 |
| Avoid new transcript stores and unrequested disclosure | SECURITY.md T2, 240/02 E2 | Passed with synthetic logs on 17 December 2026 |
| Require a current decision before sharing or adoption | 240/02 E4 | Operator trial pending |

Existing runtime retention and terminal scrollback remain under operator control. AOF creates no new transcript archive. Keep any operator-approved project feedback sanitized.

The native command uses bounded samples of earlier turns. Indexing returns opaque references, modification timestamps, counts and coverage. The operator chooses the specific excerpts to share with the active assistant and can supply a sanitized summary instead. The runtime may retain what enters its context. The real-project consent and cancellation checks remain pending.
