---
type: story
number: 07
slug: reduce-runner-overhead
title: "Reduce AOF test startup costs while preserving coverage"
parent: 239
status: in-review
owner: product-owner
created: 2026-12-15
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
depends: []
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-003-count-completed-work-once-across-interruptions, scripts/test-sharded.mjs, scripts/test-shard.mjs, scripts/workspace-tests.mjs, packages/core/src/application/bindings/spine/face.mjs, packages/core/src/cli.mjs, test/golden/fixtures/work-stream/clock.mjs, test/command/application-assembly.test.mjs, scripts/test-sharded-pool.mjs, scripts/golden.mjs, test/golden/golden-harness.test.mjs]
files: [scripts/test-workspace.mjs, scripts/test-harness.mjs, scripts/test.mjs, test/command/command-core-contract.test.mjs, test/golden/work-stream.test.mjs, test/golden/work-stream.lane.mjs, test/golden/fixtures/work-stream/run-case.mjs, test/support/golden/harness.mjs, test/support/golden/work-stream.mjs, test/command/native-units.test.mjs, test/command/index.mjs, scripts/test-sharded.mjs, test/golden/fixtures/work-stream/file-adapter.mjs, scripts/workspace-tests.mjs, scripts/test-sharded-pool.mjs, scripts/golden.mjs, test/golden/golden-harness.test.mjs]
---
# 239/07 · Reduce AOF test startup costs while preserving coverage

## User story

As an AOF contributor, I want independently runnable checks and fewer redundant processes so that fast checks reach me promptly and a failure names the responsible suite.

## Tasks

- [x] `tasks/00_inventory.feature` — Preserve the case inventory with fewer process starts

## Notes

- Compare the work-stream golden matrix with isolated in-process execution for pure behaviour. Keep real children where startup, arguments, environment, exit codes, persistence or fresh sessions are under test.
- Expose native workspace tests as attributable units under one concurrency budget. Detect missing and duplicate cases before retiring the aggregate run.
- Compare identical inventories, outputs, deliberately broken fixtures and shuffled order. Check isolation between cases. Report elapsed time and process launches separately. Retain the broader path until parity is demonstrated.
