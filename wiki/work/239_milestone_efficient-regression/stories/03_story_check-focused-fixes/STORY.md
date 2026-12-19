---
type: story
number: 03
slug: check-focused-fixes
title: "Check a fix with the smallest reliable test run"
parent: 239
status: in-progress
owner: product-owner
created: 2026-12-15
updated: 2026-12-18
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: []
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-002-account-for-obligations-at-the-existing-acceptance-boundary, packages/work/src/testing/baseline.mjs, packages/work/src/testing/importers.mjs, packages/work/src/commands/test.mjs, packages/work/src/testing/record.mjs, packages/work/src/testing/planner.mjs, packages/work/src/testing/layout.mjs, test/testing/test-fix-rounds.test.mjs, test/testing/test-command-contract.test.mjs, packages/work/src/grade.mjs, wiki/work/236_milestone_spec-delivery/VERIFICATION.md, test/testing/test-run-record.test.mjs, test/arch/testing/acd-one-selector-one-changed-set.test.mjs, packages/work/src/testing/toolchain.mjs, test/arch/command/acd-declared-program-single-speller.test.mjs, test/testing/test-layout-check.test.mjs, test/work/lifecycle/work-update-test-layout.test.mjs, test/fixtures/application/command-inventory.json]
files: [packages/work/src/commands/test.mjs, packages/work/src/testing/diagnostics.mjs, packages/work/src/testing/record.mjs, test/testing/test-fix-rounds.test.mjs, test/testing/test-command-contract.test.mjs, test/fixtures/application/command-inventory.json, packages/work/src/testing/planner.mjs, packages/work/src/testing/layout.mjs]
---
# 239/03 · Check a fix with the smallest reliable test run

## User story

As a developer, I want build to identify the failing behaviour and its affected consumers so that I can confirm a correction without waiting for an entire regression run.

## Tasks

- [x] `tasks/00_diagnose.feature` — Check the correction without an exploratory full run

## Notes

- Identify failing suites from named runs and attributed gate failures. When attribution is missing, report the gap and locate the responsible suite before choosing a retry. Exercise shared prerequisites as well as the changed code.
- Distinguish a failed assertion from a missing UI build, slow process startup, storage latency or a service that never became ready. Use cheap probes on the intended host and report the first useful failure promptly.
- Demonstrate a two-suite retry after a missing build and a broader retry for a changed shared fixture. A manual invocation of the full inventory also counts as a full run. Do not launch one to diagnose a fix.

## Reopened 18 December 2026

Confirm that real-project guardrail verification selects only the reviewed suite. Check both installed procedures and refuse a wider fallback when selection fails.
