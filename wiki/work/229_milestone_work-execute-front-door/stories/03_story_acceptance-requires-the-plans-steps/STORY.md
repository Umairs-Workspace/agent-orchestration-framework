---
type: story
number: 03
slug: acceptance-requires-the-plans-steps
title: "Acceptance refuses an item until its required steps have run"
parent: 229
status: in-review
owner: product-owner
created: 2026-12-11
updated: 2026-12-13
schema: 1
aofVersion: 0.1.0
adrs: [ADR-004]
depends: [00]
reads: [wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-004-acceptance-refuses-an-item-until-each-step-its-plan-requires-has-a-passing-record, wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-002-put-the-acceptance-gates-in-the-status-verb-unsigned-uat-work-and-a-red-scoped-audit-refuse-done, packages/contracts/src/work-plan.mjs, packages/work/src/plan-store.mjs, packages/work/src/lifecycle.mjs, packages/work/src/records.mjs, packages/work-loop/src/review-result.mjs]
files: [packages/work/src/plan-gate.mjs, packages/work/src/commands/item-status.mjs, packages/work/package.json, packages/core/src/application/bindings/commands/item-status.mjs, packages/core/src/application/assemble.mjs, packages/acd/assets/commands/verify.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, .claude/commands/aof/verify.md, .opencode/commands/aof/verify.md, .agents/skills/aof-verify/procedure.md, .codex/aof/workflows/workflow-contract.md, .aof/aof.lock.json, packages/work/test/status-gate.test.mjs, test/work/work-item-status-lifecycle.test.mjs, test/arch/work/acd-accept-runs-the-plan-gate.test.mjs, test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs, test/arch/grade/acd-gate-door-lives-in-the-command-layer.test.mjs, test/arch/work/index.mjs, test/fixtures/application/command-inventory.json, test/golden/baselines/, test/arch/testing/acd-source-directory-budget.test.mjs, .agents/skills/aof-verify/SKILL.md, .agents/skills/aof-verify/agents/openai.yaml, packages/acd/assets/manifest.json]
---
# 03 · Acceptance refuses an item until its required steps have run

## User story

As an operator whose item's plan requires a security review,
I want `aof work status <ref> done` to refuse the item until that review has a passing record,
whichever door built it,
so that running `aof work loop` directly, or building by hand, cannot skip a step the assessment
said the work needs.

## Tasks

- [x] [00 · Refuse an item missing a required step](tasks/00_refuse-an-item-missing-a-required-step.feature)
- [x] [01 · Only the operator skips a step, with a reason](tasks/01_only-the-operator-skips-a-step.feature)

## Notes

- This is the SPEC's third outsider check, and it follows 222/ADR-004 and 228/ADR-002: the gate
  is code in the status verb, not a prompt.
- `item-status.mjs` is 904 lines with six gates. The new gate lives in `plan-gate.mjs`, and the verb
  gains only the call (FF-22904).
- `code-review` keeps 222's gate and its `code-review-missing` code. The plan becomes a third
  source of "owed" beside settings and the building run. It is never checked twice.
- A range member's joint gate is 04's, because what a joint gate is waits on 229/04 Q2.
