# Research lens

A milestone's `RESEARCH.md` answers one question: "What did we learn that constrains the choices?"
Read this when a decision waits on a fact nobody has yet — a blocking unknown — before the decision
is written.

## Rules

- Report FACTS with sources (URLs, `file:line`). For each finding, state the CONSTRAINT it imposes.
- The installed dependency's own types are ground truth over published docs — verify against `node_modules` / the lockfile.
- Separate CI-testable assumptions (`@executable`) from agent-runnable live checks (`@manual`, developer-run) and genuinely human checks (`@uat`).
- Research REPORTS; it does not decide what to do about a finding — that is the decision's own
  record, an ADR in `ARCHITECTURE.md`. It writes no code, no decision and no scenario.

## What research returns

A written or updated `RESEARCH.md`, then the key findings and the constraint each imposes, as a
short list.
