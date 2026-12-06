---
type: story
number: 220
slug: codex-refinement-advisor
title: "Codex can consult an advisor during autonomous refinement"
status: done
owner: product-owner
created: 2026-12-06
updated: 2026-12-06
schema: 1
aofVersion: 0.1.0
reads: [packages/acd/assets/variants/codex/workflow.md, packages/execution/src/model-ask.mjs]
files: [packages/core/src/commands/advise.mjs, packages/execution/src/model-ask.mjs, packages/execution/src/runtime-selection.mjs, packages/acd/assets/variants/codex/workflow.md, schemas/aof.schema.json]
---

# 220 · Codex can consult an advisor during autonomous refinement

## User story

As an operator running autonomous refinement on Sol, I want it to consult Astra when competing readings would change a contract, so that it can resolve questions the project record answers and bring me the decisions I own.

## Tasks

- [x] `tasks/00_consult-during-refinement.feature` covers runtime selection, consultation and the parent’s decision.

## Configuration

In `.aof/aof.config.json`, set `work.agents.advisor` to `{"model":"gpt-6.2-astra","effort":"high"}`. Omit the block to disable consultation. The existing refine model setting selects the parent independently. In a Codex session, `aof work advise --show --json` reports availability.

The parent sends one brief per unresolved material decision. It records the consultation with the decision or open question, checks the project evidence and retains responsibility for parking or completing the story.
