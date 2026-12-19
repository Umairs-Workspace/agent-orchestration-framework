---
doc: security
---
# 241 · Approval boundaries

## Assets & trust boundaries

Treat project files, manifests, proposals and lesson content as untrusted. The operator alone decides on each revision. Running one approved suite grants no wider permission. Inventory reads no session content.

## Threats & mitigations

| # | Threat | Attack | Defended by | Surface |
| --- | --- | --- | --- | --- |
| T1 | Tampering | Real changes masquerade as a checkout conversion | 241/01 E1, E2 | executable |
| T2 | Disclosure | Inventory follows local links or reveals raw history | 241/02 E1, E2 and FF-24001 | executable |
| T3 | Misleading protection | A missed case disappears behind an earlier passing result | 241/02 E1 | executable |

No expansion of trusted directories or runner permissions. Local checkouts are assumed stable during inspection. An operator should review local overrides before updating.
