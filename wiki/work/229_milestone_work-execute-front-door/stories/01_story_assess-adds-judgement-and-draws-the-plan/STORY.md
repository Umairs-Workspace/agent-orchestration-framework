---
type: story
number: 01
slug: assess-adds-judgement-and-draws-the-plan
title: "/aof:assess adds the steps that need judgement and draws the plan"
parent: 229
status: in-review
owner: product-owner
created: 2026-12-11
updated: 2026-12-12
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002, ADR-001]
depends: [00]
reads: [wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-002-assessment-is-mechanical-first-and-a-model-only-adds-steps-each-with-its-reason, wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-001-the-plan-is-a-json-record-at-executionplanjson-and-its-vocabulary-has-one-home-in-aofcontracts, wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-005-aof-work-start-assesses-and-runs-a-range-plan-connects-item-runs-through-four-node-kinds, packages/contracts/src/work-plan.mjs, packages/work/src/plan-store.mjs, packages/work/src/ready-wave.mjs, packages/core/src/application/bindings/commands/diagram/export.mjs, packages/acd/assets/commands/add-diagram.md, test/arch/diagrams/acd-diagram-generator-named-once.test.mjs]
files: [packages/work/src/commands/assess.mjs, packages/acd/assets/commands/assess.md, packages/acd/assets/commands/loop-diagram.md, packages/acd/assets/commands/refine.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/bundle.json, packages/acd/assets/manifest.json, packages/diagrams/src/commands/plan.mjs, packages/diagrams/src/layout.mjs, packages/diagrams/src/commands/export.mjs, packages/core/src/application/bindings/commands/diagram/plan.mjs, packages/diagrams/test/diagram-layout.suite.mjs, test/diagrams/loop-diagram-command.test.mjs, test/diagrams/plan-diagram-command.test.mjs, test/diagrams/index.mjs, test/work/plan/work-assess.test.mjs, test/bundle/refine-autonomous-prose.test.mjs, test/arch/diagrams/acd-diagram-layout-single-home.test.mjs, test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs, test/loop/autonomous-shell-out-prompt.test.mjs, test/golden/baselines/, .claude/commands/aof/assess.md, .claude/commands/aof/loop-diagram.md, .claude/commands/aof/refine.md, .opencode/commands/aof/assess.md, .opencode/commands/aof/loop-diagram.md, .opencode/commands/aof/refine.md, .agents/skills/aof-assess/SKILL.md, .agents/skills/aof-assess/procedure.md, .agents/skills/aof-assess/agents/openai.yaml, .agents/skills/aof-loop-diagram/SKILL.md, .agents/skills/aof-loop-diagram/procedure.md, .agents/skills/aof-loop-diagram/agents/openai.yaml, .agents/skills/aof-refine/procedure.md, .agents/skills/aof-refine/SKILL.md, .agents/skills/aof-refine/agents/openai.yaml, packages/core/src/render-plan.mjs, packages/work/src/plan-store.mjs, packages/core/test/bundle.suite.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, wiki/prompt-audit.md, .codex/aof/workflows/workflow-contract.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, docs/acd.md, README.md, test/arch/testing/acd-source-directory-budget.test.mjs]
---
# 01 · /aof:assess adds the steps that need judgement and draws the plan

## User story

As an operator starting a milestone whose ADRs change something sensitive,
I want a model to read the decisions and add the steps they call for, each with its reason, and to
see the plan drawn,
so that a security pass that only the ADRs reveal is added before the build rather than remembered
after it, and I can check the shape of the work at a glance instead of reading JSON.

## Tasks

- [x] [00 · The judgement half only adds](tasks/00_the-judgement-half-only-adds.feature)
- [x] [01 · /aof:assess replaces aof:loop-diagram on every runtime](tasks/01_assess-replaces-loop-diagram-on-every-runtime.feature)
- [x] [02 · The plan is drawn beside it](tasks/02_the-plan-is-drawn-beside-it.feature)
- [x] [03 · Refine re-assesses at its close](tasks/03_refine-reassesses-at-its-close.feature)

## Notes

- `/aof:assess` is a v1 bundle command, so it renders under prompt version 2 as well. The v2
  overlay replaces only four commands, and `refine` is one of them. So the re-assessment step lands
  in both versions of `refine`, and in both Codex workflows (ADR-002 §6).
- The SPEC's outsider check is "an item whose ADRs change authentication gets `security-review`,
  with its reason". It is met by the model's addition when there is no `SECURITY.md`, and by the
  signal when there is one (00).
- Drawing needs the `diagram-design` generator. This machine lacks it (STATE, 2026-12-11), so the
  drawn path is proved against a fixture generator, and the unavailable path is a scenario of its
  own.
- The range diagram draws the range plan format that 04 writes. This story builds against a
  fixture range plan, per ADR-005 §3.
