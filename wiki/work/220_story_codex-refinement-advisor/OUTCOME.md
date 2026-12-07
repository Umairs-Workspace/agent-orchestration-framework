# 220 · Codex refinement advisor

## Delivered

### Consultation during autonomous refinement

A configured Codex parent can ask the selected advisor for a source-supported reading, a fact to check, or a question for the operator. The parent verifies the evidence and owns the decision.

### Runtime scope

Projects opt in through `work.agents.advisor`. Claude sessions and projects without an advisor skip the consultation.

## Assumptions

- **Model access** — the calling environment can run the Codex CLI and reach the selected advisor model.
