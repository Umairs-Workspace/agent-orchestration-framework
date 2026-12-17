---
doc: security
---
# 240 · Trust boundaries

## Assets & trust boundaries

The operator controls the local environment and runtime roots. Project config, existing files, prior assistant output and pasted text are untrusted inputs. Setup writes only to the project. Only the operator can authorize remote review. The local terminal may retain output. The operator controls who can see it.

## Threats & mitigations

| # | Threat | Attack | Defended by | Surface |
| --- | --- | --- | --- | --- |
| T1 | Tampering | A collision or redirected destination overwrites another file | FF-24001 | fitness |
| T2 | Disclosure | A sibling checkout, tool result or private turn reaches an assistant | FF-24002, 240/02 E1–E2 | executable |
| T3 | Elevation | A historical instruction masquerades as approval | ADR-002, 240/02 E4 | UAT |
| T4 | Excessive input | Logs are incomplete, oversized or unreadable | 240/02 E1 | executable |

## Native command

The inventory and the session index are separate. Neither returns raw conversation text. A session reference binds the returned excerpts to the runtime, checkout and local file. Explicit selection shares those excerpts with the active assistant. The operator may substitute a sanitized summary. Permissions for session excerpts, writing a proposal, invoking an independent provider, approving a revision, applying files and executing replay are distinct. The native procedure instructs the assistant to wait. The host manages tool permissions and the existing guardrail handlers validate the recorded decisions.
