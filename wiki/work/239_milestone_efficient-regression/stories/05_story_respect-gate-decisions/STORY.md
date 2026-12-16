---
type: story
number: 05
slug: respect-gate-decisions
title: "Stop repeated requests for the same full run"
parent: 239
status: in-review
owner: product-owner
created: 2026-12-15
updated: 2026-12-16
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: []
reads: [wiki/work/239_milestone_efficient-regression/SPEC.md, wiki/work/239_milestone_efficient-regression/SECURITY.md, wiki/work/239_milestone_efficient-regression/ARCHITECTURE.md#adr-002-account-for-obligations-at-the-existing-acceptance-boundary, packages/work/src/regression-record.mjs, packages/work/src/testing/record.mjs, test/run/regression-gate.test.mjs, packages/work/src/commands/regression-gate.mjs, packages/work/src/commands/test.mjs, packages/specification-by-example/src/answers.mjs, packages/work/src/commands/resume.mjs, packages/core/src/application/bindings/commands/test.mjs, packages/work/src/testing/toolchain.mjs]
files: [packages/work/src/commands/regression-gate.mjs, packages/work/src/commands/test.mjs, packages/work/src/testing/launch-decision.mjs, test/run/regression-gate.test.mjs, test/fixtures/application/command-inventory.json, packages/work/src/testing/record.mjs, packages/core/src/application/bindings/commands/test.mjs]
---
# 239/05 · Stop repeated requests for the same full run

## User story

As an operator, I want AOF to remember a pending or declined launch across sessions so that a retry never pressures me to approve the same expensive run again.

## Tasks

- [x] `tasks/00_operator.feature` — Respect a full-run decision across sessions

## Notes

- Before requesting a full launch, explain the uncovered checks, why targeted work or resume cannot cover them, what changed and whether the estimate fits the remaining budget. Apply the same decision to equivalent full runs initiated through AOF.
- Distinguish unanswered, pending, declined, approved and explicitly reopened requests. Reuse a pending decision. A restart, rewording, changed commit or switch from Claude to Codex cannot clear a decline for the same launch.
- Replay the fourth-launch incident from milestone 14. Check that no duplicate question or equivalent trial occurs and that an operator can explicitly reopen the decision. Be clear about commands outside AOF’s control.
