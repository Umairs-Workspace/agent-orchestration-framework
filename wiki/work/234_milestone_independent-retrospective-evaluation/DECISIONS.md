---
doc: decisions
---
# Decisions

## D1 · What evidence may leave the current session?

- **Stage:** refine
- **Settles:** 234/00 Q1
- **Decision:** Preview the bounded local packet by default. Include raw observations with provenance and keep the original session’s conclusions separate. Do not launch on missing essentials.
- **Evidence:** SPEC.md#scope and 234/ADR-001
- **Why:** As an operator I want to preview the material a fresh evaluator can see so I can spot gaps and protect unrelated work.
- **Taken:** run 20261216T233723097Z-0000

## D2 · Who can launch an evaluation and what may it decide?

- **Stage:** refine
- **Settles:** 234/01 Q1
- **Decision:** An explicit request starts one isolated call to the chosen runtime. Keep a checked finding, a sound comparison, a gap in evidence and an incomplete attempt distinct. The evaluator has no approval authority.
- **Evidence:** SPEC.md#scope and 234/ADR-002
- **Why:** As an operator I want an independent second opinion about missed concerns so I can distinguish an actionable gap from an unsupported claim.
- **Taken:** run 20261216T233723097Z-0000

## D3 · How does an opinion enter project review?

- **Stage:** refine
- **Settles:** 234/02 Q1
- **Decision:** Group the same proposed change and retain each original opinion. An explicit handoff links one opinion to a local lesson and a concrete 231 or 232 proposal. Operator decisions stand. Transfer suggestions stay local.
- **Evidence:** SPEC.md#scope and 234/ADR-003
- **Why:** As an operator I want duplicate proposals and dissent together so I can review the actual change without giving a model control of project policy.
- **Taken:** run 20261216T233723097Z-0000
