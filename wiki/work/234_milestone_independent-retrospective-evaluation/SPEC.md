---
type: milestone
number: 234
slug: independent-retrospective-evaluation
title: "A fresh evaluator proposes prevention from the evidence"
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
areas: [packages/work/src/guardrails, packages/execution/src/model-ask.mjs]
decisions: [independent retrospective evaluation, project guardrail review]
depends: [232]
---
# 234 · A fresh evaluator proposes prevention from the evidence

## Objective

An operator can ask a fresh evaluator to identify missed concerns and propose improvements
through the same process as human feedback. The operator can inspect why each proposal exists
and what would change if it were approved.

## Scope

- Offer an optional, bounded independent evaluation at retrospective time. Give it the
  objective, decisions, operator feedback, findings, relevant earlier lessons and evidence
  of which checks ran. Allow a linked incident report as evidence. Keep the originating
  session's interpretation distinguishable from observations.
- Examine cases where everything passed yet the operator intervened. Identify the faulty
  assumption, who owned it, why existing checks missed it and what would have exposed it
  earlier. Recognise recurrence across different roles, stages and lesson classifications.
- Prefer repairing an existing control, then a deterministic check, then targeted guidance
  or review. Explain the limits of each proposed check. Keep project policies local and
  flag transferable lessons for separate AOF review.
- Merge duplicate proposals while retaining attribution and dissent. A model opinion cannot
  overwrite an operator correction, approve its own change or alter its evaluation criteria.
  Show no findings, missing evidence and an incomplete evaluation as separate outcomes.
  Disabled evaluation adds no model calls.

**Demonstration.** Give the evaluator the library printing and archive download examples.
It should distinguish client ownership from evidence of interoperability and explain why
checking for a library logo cannot establish batch download support.
Use an unfamiliar integration and a sound comparison to check that it can also recommend
leaving a design alone.

**Outside this milestone.** Automatic adoption, training model weights and sending project
material to other repositories.

## Stories

- [ ] `00_story_evidence-packet` — Inspect the evidence before sharing it
- [ ] `01_story_fresh-evaluation` — Ask a fresh evaluator for prevention
- [ ] `02_story_proposal-review` — Review proposals without losing dissent

## Dependencies

`lessons-guide-agents` completes the set of proposal destinations for checks and guidance.
