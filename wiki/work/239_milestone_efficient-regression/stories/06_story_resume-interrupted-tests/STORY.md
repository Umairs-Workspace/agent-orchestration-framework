---
type: story
number: 06
slug: resume-interrupted-tests
title: "Recover verified progress after an interruption"
parent: 239
status: in-review
owner: product-owner
created: 2026-12-15
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
depends: []
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-003-count-completed-work-once-across-interruptions, packages/work/src/testing/record.mjs, scripts/test-shard.mjs, test/arch/grade/acd-gate-result-is-evidence.test.mjs, scripts/test-sharded.mjs, scripts/test-sharded-pool.mjs, scripts/test-sharded-report.mjs, packages/work/src/commands/regression-gate.mjs, test/testing/test-sharded-report.test.mjs, scripts/test-harness.mjs, test/run/regression-gate.test.mjs, packages/work/src/testing/toolchain.mjs, packages/work/src/regression-record.mjs, scripts/test-ci-summary.mjs, .github/workflows/test.yml]
files: [scripts/test-sharded.mjs, scripts/test-sharded-pool.mjs, scripts/test-sharded-report.mjs, scripts/test-checkpoint.mjs, packages/work/src/commands/regression-gate.mjs, packages/work/src/testing/checkpoint.mjs, test/testing/test-sharded-report.test.mjs]
---
# 239/06 · Recover verified progress after an interruption

## User story

As a verifier, I want a stopped run to tell me exactly what completed so that I can safely finish the missing work without starting over.

## Tasks

- [x] `tasks/00_recover.feature` — Recover evidence after a runner interruption

## Notes

- Persist the planned inventory before launch and checkpoint verified completions atomically. Preserve logs and the tested checkout long enough to evaluate resume before editing. Distinguish never-started, interrupted, failed and completed checks.
- Interrupt a small fixture during a packed group and while writing its report. Resume the smallest safe unit, respecting ordered fixtures. Count each required result once across attempts.
- Reject stale, corrupt or missing evidence. A timeout must leave an actionable account of unfinished work even if the outer process exits first. Preserve the original attempt and the time already spent.
