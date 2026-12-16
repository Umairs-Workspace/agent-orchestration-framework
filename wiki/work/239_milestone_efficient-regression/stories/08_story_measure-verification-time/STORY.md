---
type: story
number: 08
slug: measure-verification-time
title: "Make the 30-minute verification target measurable"
parent: 239
status: in-review
owner: product-owner
created: 2026-12-15
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
depends: []
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-003-count-completed-work-once-across-interruptions, scripts/test-sharded-report.mjs, packages/work/src/regression-record.mjs, packages/work/src/commands/regression-gate.mjs, packages/work/src/commands/test.mjs, packages/work/src/testing/record.mjs, packages/work/src/testing/toolchain.mjs, scripts/test-sharded.mjs, scripts/test-harness.mjs, scripts/test-sharded-pool.mjs, test/run/regression-gate.test.mjs, packages/work/src/testing/launch-decision.mjs, test/testing/test-sharded-report.test.mjs, .aof/aof.config.json, wiki/work/TESTING.md, scripts/test-checkpoint.mjs, scripts/test-ci-summary.mjs, package.json, wiki/planning/research/RESEARCH-test-selection-and-regression.md, packages/work/src/testing/planner.mjs, packages/work/src/testing/evidence.mjs, packages/work/src/testing/checkpoint.mjs, packages/work/src/testing/trusted-ci.mjs, scripts/test-selection-replay.mjs, scripts/test-workspace.mjs, scripts/test-shard.mjs, scripts/golden.mjs, test/testing/test-layout-check.test.mjs, test/integration/cli.mjs, test/integration/features/work-memory.feature, test/arch/command/acd-cli-entry-executes.test.mjs, test/grade/grade-skipped-is-not-evidence.test.mjs, test/grade/grade-green-is-evidence.test.mjs, packages/work/test/grade-command.test.mjs, packages/work/test/commands.test.mjs, packages/work/test/mutations.test.mjs, test/golden/index.mjs, test/golden/work-stream.test.mjs, test/support/golden/work-stream.mjs, scripts/build-sea.mjs]
files: [scripts/test-sharded.mjs, scripts/test-sharded-pool.mjs, scripts/test-harness.mjs, scripts/test-timings.mjs, scripts/benchmark-verification.mjs, packages/work/src/commands/regression-gate.mjs, packages/work/src/testing/verification-time.mjs, test/testing/test-sharded-report.test.mjs, wiki/work/TESTING.md, packages/work/src/commands/test.mjs, packages/work/src/testing/launch-decision.mjs, test/run/regression-gate.test.mjs, .aof/aof.config.json, scripts/workspace-runtime-audit.json, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/yarn-installation.test.mjs, test/golden/index.mjs, test/golden/work-stream.test.mjs, test/golden/work-stream-execution.test.mjs]
---
# 239/08 · Make the 30-minute verification target measurable

## User story

As an operator, I want realistic estimates and an elapsed-time breakdown so that I can tell whether a verification decision will fit the available time and what to fix when it does not.

## Tasks

- [x] `tasks/00_budget.feature` — Account for elapsed verification time

## Notes

- Merge timings by file and relevant environment. Preserve other samples through partial runs and concurrent writes. Distinguish cold, warm, stale, interrupted and contended observations.
- Use a fixed representative mix of pure, process-heavy, native and integration checks. Compare two, four and eight workers on a declared host before broadening the experiment. Include the first useful failure, total worker time and wall time.
- Measure request to verdict across setup, queues, launches, retries and reporting. Report p50 and p95 with sample counts, overruns and incomplete attempts. Evaluate two-minute focused feedback and ten-minute typical decisions against the 30-minute overall target. At the limit preserve progress, explain the bottleneck and withhold incomplete sign-off. A new attempt cannot reset the measurement.
