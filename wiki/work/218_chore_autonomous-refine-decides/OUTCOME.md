# 218 · Autonomous refine decides from evidence instead of asking — Outcome

## Delivered

### One autonomous rule across every runtime's refine
Codex's refine skill requires answers to business and policy questions only without `--autonomous`,
and every runtime's discovery beat (discovery and operator-aware) opens with the `--autonomous`
decision procedure before any asking instruction, which applies only to runs without the flag.

### Breakdown candidates still reach the decision register
A decision candidate written to STORY.md Notes at breakdown answers no example-map question, for
the product owner and for refine's strike step, so an autonomous decision is still recorded in
DECISIONS.md as `decided D<n>`.

### Domain questions never close by ADR
The operator-aware architect closes a `domain` question by a sourced finding, the operator's
answer, or under `--autonomous` a recorded decision, and never by an ADR.

### Configuration values never block a Contract
A value the build can take as configuration is not one of refine's five blocks: the contract
specifies its purpose and limits, and execution supplies the value.
