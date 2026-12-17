---
doc: security
---
# 234 · Independent evaluation

## Assets & trust boundaries

Project records, incident text and model replies are untrusted data. Only the operator chooses whether to share the preview with a runtime. Local project files and provider installations remain under the operator's control.

## Threats & mitigations

| # | Threat | Attack | Defended by | Surface |
| --- | --- | --- | --- | --- |
| T1 | Disclosure | An incident escapes the project or brings unrelated material | FF-23401 | fitness |
| T2 | Elevation | A report starts tools, selects its own criteria or grants approval | FF-23402 | fitness |
| T3 | Tampering | A recommendation changes an existing decision or hides dissent | FF-23403 | fitness |

## Residual risk

An operator must review the preview for sensitive text before using a provider. Local checks establish provenance and shape. A person judges the recommendation and its limits.

The provider runs in a fresh temporary directory under its installed policies.
Claude uses restricted safe mode. Codex disables the named tool features, web
search and configured MCP servers in a read-only sandbox. Managed policies and
the installed executables remain trusted. The local evaluation history retains
the shared packet. Selecting a recommendation copies its observation and opinion
into the ordinary project review history.
