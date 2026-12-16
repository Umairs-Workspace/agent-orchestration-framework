---
type: story
number: 02
slug: evaluate-selection
title: "Catch missed regressions before trusting automatic selection"
parent: 239
status: in-review
owner: product-owner
created: 2026-12-15
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: [239/01]
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-001-explain-the-complete-change-before-narrowing, wiki/planning/research/RESEARCH-test-selection-and-regression.md, packages/work/src/testing/planner.mjs, scripts/test-ci-summary.mjs, scripts/test-sharded.mjs, .aof/aof.config.json, packages/work/package.json]
files: [scripts/test-selection-replay.mjs, test/fixtures/selection/incidents.json, test/testing/test-selection-replay.test.mjs, test/testing/index.mjs, .github/workflows/test.yml, packages/work/package.json]
---
# 239/02 · Catch missed regressions before trusting automatic selection

## User story

As a maintainer, I want to compare proposed checks with known failures so that faster acceptance cannot silently hide a regression.

## Tasks

- [x] `tasks/00_compare.feature` — Check selection against independent observations

## Notes

- Replay historical changes including 219, 222, 228, 229, 230 and 236 where suitable evidence exists. Withhold outcomes from the selector. Include a small fix, deleted inputs, shared contracts and changes to the selector itself.
- Check the work-stream goldens, CLI startup limit and board freshness failure from 236. Each known failure must be selected or trigger broader coverage. Make unavailable comparisons explicit.
- Compare recommendations against independent integration, release or scheduled runs. Report misses, unnecessary runs, fallback rate and elapsed time saved. Keep unproven rules advisory. A newly observed miss restores broader coverage for the affected rule until corrected.
