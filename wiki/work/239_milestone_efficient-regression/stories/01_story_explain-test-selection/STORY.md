---
type: story
number: 01
slug: explain-test-selection
title: "Explain the proposed checks during refinement"
parent: 239
status: in-review
owner: product-owner
created: 2026-12-15
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001]
depends: []
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-001-explain-the-complete-change-before-narrowing, packages/work/src/testing/importers.mjs, packages/work/src/testing/suites.mjs, packages/work/src/testing/targeted.mjs, packages/work/src/testing/record.mjs, test/arch/testing/acd-one-selector-one-changed-set.test.mjs, packages/work/src/testing/changed.mjs, packages/work/src/commands/test.mjs, packages/core/src/application/bindings/commands/test.mjs, test/testing/test-importer-scan.test.mjs, test/testing/test-command-contract.test.mjs, test/fixtures/application/command-inventory.json, packages/work/src/records.mjs, packages/work/src/audit/controls.mjs, test/command/application-assembly.test.mjs]
files: [packages/work/src/testing/planner.mjs, packages/work/src/testing/changed.mjs, packages/work/src/commands/test.mjs, packages/core/src/application/bindings/commands/test.mjs, test/testing/test-importer-scan.test.mjs, test/testing/test-command-contract.test.mjs, test/fixtures/application/command-inventory.json, packages/work/src/testing/targeted.mjs]
---
# 239/01 · Explain the proposed checks during refinement

## User story

As a reviewer, I want to see the tests a change could affect and the reason for each selection so that I can catch missing coverage before a costly run.

## Tasks

- [x] `tasks/00_plan.feature` — Explain a proposed regression plan before running it

## Notes

- At refinement, propose the scope from the intended change and project rules. Capture the base revision. Reconcile the proposal with the entire change through the candidate, including committed work, local edits, deletions, renames and unrelated concurrent work.
- Combine runner knowledge with mapped owners, shared fixtures, published assets, downstream readers, prior failures and mandatory controls. Show unknowns, estimated cost and why the scope broadened. A clean working directory alone says nothing about the item.
- Present one strategy in SPEC for both delivery methods. Keep the detailed inventory with run data. Allow additions, protect required checks and explain any plan change before collecting fresh proof. A missing base or unbounded change requires broader coverage.
