# 221 · Autonomous refine and continue sessions can consult an advisor on either runtime — Outcome

## Delivered

### Advisor on every runtime pairing
Autonomous refine and continue can consult an advisor under all four Claude/Codex parent and advisor pairings from one `work.agents.advisor` block. Claude-to-Claude uses Claude Code's native tool (m221/00, m221/01), every other pairing uses one bounded child through `aof work advise` (m221/00), and the installed procedures say when to consult (m221/02). All eight phase and pairing combinations were exercised live with real providers.

### Advisor-free sessions are unchanged
A project with no `work.agents.advisor` and no attached `/advisor` refines and continues as before: discovery answers `disabled`, nothing is launched, and no session carries `--advisor`.

## Assumptions

- **Claude Code's native advisor stays available to the account** — it is an experimental feature with a minimum version (2.1.260 for print use) and a published eligibility table, measured on 2.1.336 (RESEARCH.md).
- **Codex automatic review grants the one-shot's escalation** — when it refuses, or a parent does not ask, a Codex parent decides without advice (m221/F-01).

## Gaps

### Verify and repair consult points
- **Status:** open-by-decision
- **Discharge condition:** refine and continue consultation proves out in use, and the operator schedules verify and repair consult points (operator, 2026-12-06).
Verify and repair carry no consult directive, and FF-22102 holds that.

### Advisor use in `aof work observe`
- **Status:** open-by-decision
- **Discharge condition:** research shows the transcript's `advisorModel` field and `advisor_tool_result` blocks are a reliable format to count.
Observe does not report advisor consultations. The live matrix located them in the stream-json transcript by hand.
