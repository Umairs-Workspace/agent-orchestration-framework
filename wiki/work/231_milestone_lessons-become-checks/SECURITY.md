---
doc: security
---
# 231 · Review boundaries

## Assets & trust boundaries

Treat feedback, candidate contents, paths and local proposals as untrusted data. Reviewers control project files and permission to execute the configured runner.

## Threats & mitigations

| # | Threat | Attack | Defended by | Surface |
|---|---|---|---|---|
| T1 | Elevation | Feedback supplies commands or grants approval | FF-23101 | fitness |
| T2 | Tampering | Candidate changes after approval or escapes the project | 231/00 E4 | executable |
| T3 | Spoofing | Missing or skipped case masquerades as coverage | 231/00 E5 | executable |

## Residual risk

A trusted reviewer must check that the named examples really test the behaviour. Local files and reports rely on the project's existing trust model. Use the clean checkout exercise in E6.
