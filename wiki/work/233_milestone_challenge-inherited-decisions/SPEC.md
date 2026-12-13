---
type: milestone
number: 233
slug: challenge-inherited-decisions
title: "New evidence can reopen an accepted decision"
status: not-started
owner: product-owner
created: 2026-12-12
updated: 2026-12-12
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
depends: [230]
---
# 233 · New evidence can reopen an accepted decision

## Objective

An executing agent that encounters evidence against an ADR can challenge it during
refinement, build or verification. The operator can see exactly which work is affected and
resolve the challenge without rewriting delivered history.

## Scope

- For consequential decisions, identify the assumption, supporting evidence and a concrete
  observation that would overturn it. Apply this to inherited choices when relied upon.
  Older decisions need no bulk rewrite.
- Give every role a way to report a conflict with the project objective, an approved principle
  or observed behaviour, even when no guardrail anticipated it. Cite the decision clause,
  counterexample, consequence and affected work. A reviewer may request evidence without
  declaring the design wrong.
- Reuse the independent decision review and operator questions from 230. A credible
  contradiction suspends reliance on the affected choice even when the ADR text is unchanged.
  Preserve unrelated work and existing attempt budgets. Check the same state on resume,
  direct build and acceptance.
- Let the operator retain the choice with evidence and a reason, or request a superseding
  decision. Reconcile affected contracts and checks before resuming. Preserve the original
  record and show the current applicable decision in later briefs and recall. A partial
  supersession leaves the other clauses in force.

**Demonstration.** Start with a clean review of a connector that calls a tool by its manifest
name. Supply a peer tool listing and a failed call that contradict that assumption. The agent
raises the conflict before proposing a change to the peer. Replace only the binding clause.
A fresh session sees server-level binding and the remaining client-neutrality requirements.
A peer that actually offers the agreed interface does not trigger a challenge.

**Outside this milestone.** Blanket re-review on every build, silent ADR edits and automatic
resolution of disputed product decisions.

## Stories

To be broken down.

## Dependencies

Milestone 230 supplies the independent reviewer, revision checks and operator resolution. A challenge can arise without any prior lesson.
