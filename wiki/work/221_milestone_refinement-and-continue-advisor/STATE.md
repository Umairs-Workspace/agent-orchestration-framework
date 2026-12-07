---
doc: state
---
# 221 · Autonomous refine and continue sessions can consult an advisor on either runtime — State

## Progress

- Framed and refined 2026-12-06. Built in order: 00 (routing and the bounded response), 01 (native launch), 02 (installed procedures), in `d1fb7849`.
- Verified and accepted 2026-12-06. Sign-off was focused, as the operator directed; the whole tree was not run. All eight live pairing and phase combinations were exercised with real providers. See [VERIFICATION.md](VERIFICATION.md).

## Notes & decisions

Durable decisions live in [ARCHITECTURE.md](ARCHITECTURE.md) (ADR-001 to ADR-004) and the SPEC's scope:
- Claude to Claude uses Claude Code's native advisor; aof decides where it is consulted.
- Consult points cover refine and continue only.
- An advisor attached with `/advisor` counts as configured.
- `advisorModel` is never written into project settings.

Carried forward:
- Codex procedure guidance on the sandbox: m221/F-01, open in the backlog.
- Loop-start refusal of an ineligible native pair: a 221/01 outcome gap, open by decision.
- `AOF_ADVISOR_CLAUDE_EXECUTABLE` and `AOF_ADVISOR_CODEX_EXECUTABLE` are test seams for the verb's suites. No procedure sets them.

## Feedback (for retro) — archived

Triaged at the close. Two notes became lessons: the variant mechanism (221/02 R1) and the ungated
220 accept (221 R2). The loop-start refusal is now 221/01's outcome gap. The alias table's dependence
on Claude Code 2.1.336 is now an assumption in 221/01's outcome. The `@manual` live matrix ran at verify.
