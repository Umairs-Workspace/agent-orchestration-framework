# 02 · Consult on material refine and continue decisions — Outcome

## Delivered

### Consult points in the installed procedures
The Claude and Codex refine and continue procedures carry one "Consulting an advisor" section. Refine names a story boundary, an acceptance criterion or whether to park; continue names a contract the code cannot meet, a design choice the ADRs leave open, and the same red after one correction. In both, the parent consults once per decision.

### Precedence and fallback
A Claude session uses a visible native advisor tool, including one attached with `/advisor`, and never also starts `aof work advise`. Otherwise it consults only when `aof work advise --show --json` reports a configured one-shot route. Any other answer, error or timeout ends the attempt, and the parent continues from primary evidence.

### Parent-owned decision record
The parent checks the advice against the cited source, keeps grants, sign-offs and contract amendments with their owners, and records the consultation, route, outcome, checked source and decision or exact open question in the decision's DECISIONS.md entry.

### Runtime-scoped delivery
The section is installed as an always-on, runtime-scoped fragment (`fragments/advisor/`) that needs no config key. OpenCode's refine and continue render byte-identical to their source. `aof work update` delivers it to each repo.

## Assumptions

- **A Codex parent's host lets the one-shot leave its sandbox** — under automatic review, the reviewer decides each escalation, and in the live matrix it refused two of six. A refusal, or a child run inside the sandbox, leaves the parent deciding without advice (m221/F-01).

## Gaps

### Codex procedure guidance on the sandbox
- **Status:** open
- **Discharge condition:** the Codex fragments tell the parent that the one-shot must leave the sandbox, to request that once with a justification naming the operator-configured advisor, and to treat a refusal as the end of the attempt (m221/F-01).
The Codex consult section does not mention the sandbox, so whether a Codex parent's consultation reaches its advisor depends on the model choosing to escalate and the reviewer allowing it.
