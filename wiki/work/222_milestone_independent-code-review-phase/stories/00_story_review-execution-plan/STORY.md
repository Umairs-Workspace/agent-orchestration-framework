---
type: story
number: 00
slug: review-execution-plan
title: "Select and resume the review model independently"
parent: 222
depends: []
status: not-started
adrs: [ADR-001]
owner: product-owner
created: 2026-12-06
updated: 2026-12-06
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md#ADR-001, wiki/work/222_milestone_independent-code-review-phase/RESEARCH.md, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/execution/src/session-model.mjs, packages/execution/src/runtime-selection.mjs, packages/contracts/src/loop-bounds.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/commands/loop.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/core/src/application/bindings/mesh/worker-execution.mjs, schemas/aof.schema.json, packages/execution/test/session-model.suite.mjs, packages/execution/test/runtime-selection.suite.mjs, test/loop/work-loop-declaration.test.mjs, test/loop/loop-command-resume.test.mjs, test/arch/session/acd-runtime-choice-owner.test.mjs, README.md, packages/work-loop/test/runtime/phases.suite.mjs, packages/core/test/codex-ownership.suite.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/loop.mjs]
files: [packages/execution/src/session-model.mjs, packages/execution/src/runtime-selection.mjs, packages/contracts/src/loop-bounds.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/commands/loop.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/core/src/application/bindings/mesh/worker-execution.mjs, schemas/aof.schema.json, packages/execution/test/session-model.suite.mjs, packages/execution/test/runtime-selection.suite.mjs, test/loop/work-loop-declaration.test.mjs, test/loop/loop-command-resume.test.mjs, test/arch/session/acd-runtime-choice-owner.test.mjs, README.md, packages/work-loop/test/runtime/phases.suite.mjs, packages/core/test/codex-ownership.suite.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/loop.mjs]
---
# 00 · Select and resume the review model independently

## User story

As the operator, I want to choose a review model and effort separately from the builder, so a stronger reviewer can check work while each phase keeps its own budget and a resumed loop keeps its original choices.

## Tasks

- [ ] [Review has its own effective runtime, model and effort](tasks/00_review-choice.feature)
- [ ] [Resume the review selection that belongs to the loop](tasks/01_pinned-plan.feature)
- [ ] [Code review runs only when it is turned on](tasks/02_enable.feature)
