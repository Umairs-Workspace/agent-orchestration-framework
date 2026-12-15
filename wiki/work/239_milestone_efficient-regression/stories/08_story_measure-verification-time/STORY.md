---
type: story
number: 08
slug: measure-verification-time
title: "Make the 30-minute verification target measurable"
parent: 239
status: not-started
owner: product-owner
created: 2026-12-15
updated: 2026-12-15
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
depends: []
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-003-count-completed-work-once-across-interruptions, scripts/test-sharded-report.mjs, packages/work/src/regression-record.mjs]
files: [scripts/test-sharded.mjs, scripts/test-sharded-pool.mjs, scripts/test-harness.mjs, scripts/test-timings.mjs, scripts/benchmark-verification.mjs, packages/work/src/commands/regression-gate.mjs, packages/work/src/testing/verification-time.mjs, test/testing/test-sharded-report.test.mjs, wiki/work/TESTING.md]
---
# 239/08 · Make the 30-minute verification target measurable

## User story

As an operator, I want realistic estimates and an elapsed-time breakdown so that I can tell whether a verification decision will fit the available time and what to fix when it does not.

## Tasks

- [ ] `tasks/00_budget.feature` — Account for elapsed verification time

## Notes

- Merge timings by file and relevant environment. Preserve other samples through partial runs and concurrent writes. Distinguish cold, warm, stale, interrupted and contended observations.
- Use a fixed representative mix of pure, process-heavy, native and integration checks. Compare two, four and eight workers on a declared host before broadening the experiment. Include the first useful failure, total worker time and wall time.
- Measure request to verdict across setup, queues, launches, retries and reporting. Report p50 and p95 with sample counts, overruns and incomplete attempts. Evaluate two-minute focused feedback and ten-minute typical decisions against the 30-minute overall target. At the limit preserve progress, explain the bottleneck and withhold incomplete sign-off. A new attempt cannot reset the measurement.
