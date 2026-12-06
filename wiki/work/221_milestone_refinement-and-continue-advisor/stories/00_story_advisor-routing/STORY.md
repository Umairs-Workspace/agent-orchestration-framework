---
type: story
number: 00
slug: advisor-routing
title: "Ask the configured advisor from either runtime"
parent: 221
depends: []
status: in-review
adrs: [ADR-001]
owner: product-owner
created: 2026-12-06
updated: 2026-12-06
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/221_milestone_refinement-and-continue-advisor/ARCHITECTURE.md#ADR-001, wiki/work/221_milestone_refinement-and-continue-advisor/RESEARCH.md, packages/core/src/application/bindings/command-core.mjs, packages/execution/src/codex-executable.mjs, packages/core/src/commands/advise.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/execution/src/model-ask.mjs, packages/execution/src/runtime-selection.mjs, schemas/aof.schema.json, packages/execution/test/model-ask.suite.mjs, packages/execution/test/runtime-selection.suite.mjs, packages/core/test/work-delegation.suite.mjs, test/arch/memory/acd-recall-pick-launch.test.mjs, README.md]
files: [packages/core/src/commands/advise.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/execution/src/model-ask.mjs, packages/execution/src/runtime-selection.mjs, schemas/aof.schema.json, packages/execution/test/model-ask.suite.mjs, packages/execution/test/runtime-selection.suite.mjs, packages/core/test/work-delegation.suite.mjs, test/arch/memory/acd-recall-pick-launch.test.mjs, README.md]
---
# 00 · Ask the configured advisor from either runtime

## User story

As an operator using either runtime, I want a parent to get one bounded answer from my chosen advisor so that it can check a decision without giving up control of the work.

## Tasks

- [x] [Resolve the configured advisor consistently](tasks/00_infer-runtime.feature)
- [x] [Consult through the route owned by the runtime pair](tasks/01_dispatch.feature)
- [x] [Keep consultation bounded and optional](tasks/02_bounded-fallback.feature)
