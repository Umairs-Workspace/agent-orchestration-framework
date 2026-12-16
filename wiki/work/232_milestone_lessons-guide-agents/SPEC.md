---
type: milestone
number: 232
slug: lessons-guide-agents
title: "Relevant lessons reach Claude and Codex before they decide"
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
depends: [231, 229]
---
# 232 · Relevant lessons reach Claude and Codex before they decide

## Objective

An operator can approve guidance for a concern that a code check cannot fully settle.
The next relevant session receives the lesson before making the decision, even when its
memory query, role or starting directory would have missed it.

## Scope

- Extend the same proposal and approval process to project rules, review questions and
  evidence requirements. Record which part is mechanically checked and which part needs
  judgement. Allow a test and guidance to cover different parts of one lesson.
- Match by the decision being made, affected areas and work phase. Reassess when refinement
  discovers a new boundary. Explain each match in the plan or phase brief. Keep unrelated
  work free of extra instructions and model calls.
- Render the existing AOF rule asset for Claude Code and Codex. Preserve operator-authored
  files and report any loss of path specificity. In AOF-driven sessions supply applicable
  guidance directly to the responsible phase, including a root-launched Codex session.
  Avoid duplicating the same instruction in the brief.
- When independent evidence is required, capture its source and the claim it supports.
  AOF can check that the evidence was supplied. The reviewer judges whether it supports
  the claim. Missing evidence must remain visible on resume and direct execution.

**Demonstration.** Use a fictional archive download contract as a `mistake` owned by the
architect. In a new integration story on both runtimes, show that it reaches the architect
before drafting an ADR and the developer before replacing a connector. A fixture copied
from our own manifest cannot demonstrate how the peer behaves. A peer implementation or
observed interaction can. An unrelated documentation change receives no such instruction.

**Outside this milestone.** Reopening a disputed ADR, changing runtime permissions and
turning a single connector’s implementation choices into universal AOF rules.

## Stories

- [ ] `00_story_approve-guidance` — Review guidance alongside a project check
- [ ] `01_story_render-project-rules` — Apply the approved rule to Claude and Codex
- [ ] `02_story_deliver-at-decision` — Carry the lesson and evidence to the next decision

## Dependencies

`lessons-become-checks` supplies the approved project guardrails. Milestone 229 supplies assessment and the execution plan.
