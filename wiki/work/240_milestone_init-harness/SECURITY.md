---
doc: security
---
# 240 · Trust boundaries

## Assets & trust boundaries

The operator controls the local environment and runtime roots. Project config, existing files, prior assistant output and pasted text are untrusted inputs. Neither the project nor a conversation can authorize account installation or remote review. The local terminal may retain output. The operator controls who can see it.

## Threats & mitigations

| # | Threat | Attack | Defended by | Surface |
| --- | --- | --- | --- | --- |
| T1 | Tampering | A collision or redirected destination overwrites another file | FF-24001 | fitness |
| T2 | Disclosure | A sibling checkout, tool result or private turn reaches an assistant | FF-24002, 240/02 E1–E2 | executable |
| T3 | Elevation | A historical instruction masquerades as approval | ADR-002, 240/02 E4 | UAT |
| T4 | Excessive input | Logs are incomplete, oversized or unreadable | 240/02 E1 | executable |
