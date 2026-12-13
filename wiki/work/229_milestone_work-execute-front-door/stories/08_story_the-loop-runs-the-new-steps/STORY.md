---
type: story
number: 08
slug: the-loop-runs-the-new-steps
title: "The loop runs a security review, a benchmark and an approval"
parent: 229
status: in-review
owner: product-owner
created: 2026-12-11
updated: 2026-12-13
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
depends: [02]
reads: [packages/work-loop/src/plan-steps.mjs, wiki/work/229_milestone_work-execute-front-door/ARCHITECTURE.md#adr-003-the-loop-reads-its-step-list-from-the-plan-code-review-becomes-the-first-step-expressed-this-way, wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md, packages/contracts/src/work-plan.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/stop.mjs, .aof/guides/security.md, packages/execution/src/runtime-selection.mjs]
files: [packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/cycle.mjs, packages/contracts/src/loop-bounds.mjs, schemas/aof.schema.json, packages/core/src/application/bindings/config-inspect.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/review-result.mjs, packages/work-loop/src/ask.mjs, packages/acd/assets/commands/review.md, packages/acd/assets/v2/commands/review.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/manifest.json, .claude/commands/aof/review.md, .opencode/commands/aof/review.md, .agents/skills/aof-review/procedure.md, .codex/aof/workflows/workflow-contract.md, .aof/aof.lock.json, test/loop/plan/loop-runs-the-new-steps.test.mjs, test/loop/plan/index.mjs, test/support/loop/code-review-fixture.mjs, test/arch/loop/acd-loop-narrates-in-flight.test.mjs, test/arch/loop/acd-loop-cap-single-home.test.mjs, test/golden/baselines/, test/arch/testing/acd-source-directory-budget.test.mjs, .agents/skills/aof-review/SKILL.md, .agents/skills/aof-review/agents/openai.yaml]
---
# 08 · The loop runs a security review, a benchmark and an approval

## User story

As an operator whose item's plan asks for a security pass, a benchmark or my approval,
I want the loop to run each of them in its place between build and verify,
so that these steps happen on every run the plan covers, instead of being skipped because nobody
asked for them that day.

## Tasks

- [x] [00 · A security review runs cold](tasks/00_a-security-review-runs-cold.feature)
- [x] [01 · A benchmark runs the configured command](tasks/01_a-benchmark-runs-the-configured-command.feature)
- [x] [02 · An approval waits for a person](tasks/02_an-approval-waits-for-a-person.feature)

## Notes

- `security-review` is code review's mechanism with one lens: a cold session, the installed review
  procedure, a validated verdict, and Blockers sent back through `decideReviewGate` within the
  shared review bound (ADR-003 §2, FF-22202).
- `approve` uses the existing ask, so it reaches the operator wherever the loop's asks do today. It
  is never settled by a model, even under `--autonomous`.
- `benchmark` runs the project's configured `work.benchmark` command, and exit 0 passes (the
  operator's answer to Q1, 2026-12-12). A plan holding it in a project without the key refuses
  before the run starts, which is how a project discovers the key.
