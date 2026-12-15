---
doc: security
---
# 239 · Evidence boundaries

## Assets & trust boundaries

The project owns test selection policy. Test output, checkpoint files and
imported results require validation before use. Operator answers remain
under the owning item's question and answer system.

## Threats & mitigations (STRIDE)

| # | Threat (STRIDE) | Attack | Defended by | Surface | Status |
|---|---|---|---|---|---|
| T1 | Tampering | An unrelated or stale result claims coverage | 239/04 E2, ADR-002 | @executable | planned |
| T2 | Spoofing | A repeated request claims fresh approval | 239/05 E2 | @executable | planned |
| T3 | Tampering | An incomplete report omits outstanding work | 239/06 E2 | @executable | planned |

## Residual risk

Trusted CI transport and the operator's project configuration remain trust
anchors. AOF cannot police shell commands outside its own invocation paths.
