---
type: story
number: 04
slug: reuse-valid-evidence
title: "Run only the checks still needed for sign-off"
parent: 239
status: in-progress
owner: product-owner
created: 2026-12-15
updated: 2026-12-21
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: []
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-002-account-for-obligations-at-the-existing-acceptance-boundary, packages/work/src/commands/item-status.mjs, packages/work/src/testing/toolchain.mjs, packages/work/src/commands/test.mjs, packages/work/src/commands/regression-gate.mjs, packages/work/src/testing/targeted.mjs, packages/work/src/testing/record.mjs, test/testing/test-run-record.test.mjs, test/run/regression-gate.test.mjs, packages/work/src/testing/planner.mjs, packages/work/package.json]
files: [packages/work/src/testing/targeted.mjs, packages/work/src/testing/evidence.mjs, packages/work/src/testing/record.mjs, packages/work/src/commands/test.mjs, packages/work/src/commands/regression-gate.mjs, test/testing/test-run-record.test.mjs, test/run/regression-gate.test.mjs, test/fixtures/application/command-inventory.json, packages/work/src/testing/trusted-ci.mjs, packages/work/src/testing/planner.mjs]
---
# 239/04 · Run only the checks still needed for sign-off

## User story

As a verifier, I want to see which earlier passes are still valid after an edit so that I can sign off the complete plan without repeating unaffected tests.

## Tasks

- [x] `tasks/00_reconcile.feature` — Reconcile prior local and CI passes

## Notes

- Start from a complete list of obligations. For each, show the source of any usable local or trusted CI result and what invalidated a stale result. Check test identity, inputs, dependencies, fixtures, toolchain, environment, policy and inventory.
- Change a single reader after a red run, then a shared fixture and then the runner. Widen invalidation whenever the dependency boundary is uncertain. A Linux result cannot settle a macOS-only requirement.
- Reconcile every obligation at acceptance. Missing, interrupted, skipped or superseded results cannot pass. A result of nothing but skipped cases is a skipped result. A deliberate skip beside passing cases is not: the passes count and the skip is named beside them. Preserve current-revision proof, live observations and human approvals. Record the base, candidate, coverage and provenance in existing evidence locations.

## Project trial for milestone 20 · 19 December 2026

Reconcile selected suites before an opted-in full gate, including inventories larger than the usual 200 records.

Both project configurations enable `work.regressionPreflight`. The launch derives its own base from the last full green row or the commit adding the milestone SPEC. An unavailable base expands coverage. The preflight uses existing item receipts and preserves the full gate, targeted plan and checkpoint paths.

## Project trial for milestone 21 · 20 December 2026

Prefer the same milestone’s latest full green gate. For a first gate, keep an isolated SPEC addition as the baseline. Compare a mixed addition against its parent. A missing or ambiguous parent requires full coverage. Accept `--expect-content` on named item runs so a changed checkout can stop the next batch without spending a launch.

## Project trial for milestone 22 · 21 December 2026

Preserve unfinished work when a runner declines to start, show every failing suite and recheck the tested content before acceptance.

Workforce 22/R2–R4 exposed three separate costs. For projects using regression preflight, compare the checkout with the green full gate at acceptance. Allow only the owning milestone’s completion records and narrow status and assessment metadata. Keep the suite index visible after the last diagnostic. An explicit pre-launch refusal with no contrary test evidence must leave the interrupted row resumable and preserve valid named passes.
