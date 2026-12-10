---
type: story
number: 04
slug: tune-earns-its-place-or-goes
title: "Tune and the acceptor commit a proposal or are removed"
parent: 228
status: not-started
owner: product-owner
created: 2026-12-09
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
adrs: [ADR-005]
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-005-keep-tune-and-the-acceptor-only-if-a-wired-proposal-can-commit-the-test-is-fixed-here, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/RESEARCH.md, packages/contracts/src/loop-bounds.mjs, packages/work/src/acceptor/admissibility.mjs, packages/work/src/acceptor/ledger.mjs, packages/work/src/acceptor/rule.mjs, packages/work/src/acceptor/source-units.mjs, packages/work/src/tune/distance.mjs, packages/work/src/tune/provenance.mjs]
files: [packages/work/src/commands/tune.mjs, packages/work/src/commands/acceptor.mjs, packages/work/src/tune/formation.mjs, packages/work/src/acceptor/criterion.mjs, packages/work/test/tune.test.mjs, packages/work/test/source-units.test.mjs, packages/work/test/audit-faces.test.mjs, test/planning/tune-command.test.mjs, test/planning/tune-corpus.test.mjs, test/grade/acceptor-command.test.mjs, test/grade/acceptor-admissibility.test.mjs, test/arch/planning/acd-tune-carries-no-second-rule.test.mjs, test/arch/planning/acd-tune-writes-nothing.test.mjs, test/arch/work/acd-report-only-is-the-default.test.mjs, test/command/command-core-contract.test.mjs, test/fixtures/application/command-inventory.json, packages/acd/assets/commands/verify.md, packages/core/src/application/bindings/commands/tune.mjs, packages/core/src/application/bindings/commands/acceptor.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/assemble.mjs, packages/acd/assets/loops/speed-thoroughness-autonomy.md]
---
# 04 · Tune and the acceptor commit a proposal or are removed

## User story

As a maintainer of aof's controls,
I want tune and the acceptor either to commit a real proposal or to be gone,
so that the control layer carries no verb that reports 60 proposals and can commit none of them.

## Tasks

To be authored at the Contract stage (`aof:refine 228/04`).

## Notes

- Measured at refine (RESEARCH R7): 57 of 60 proposals are `story-sizing` with no target. The one
  knob proposal is blocked because its knob is unset. All 60 carry `accepted-items-absent`.
- ADR-005 fixes the wiring (retire `story-sizing`, and hand each knob its resolved value) and the
  keep-or-delete test, before anyone builds. The Contract carries both outcomes as rules, and the
  build applies exactly one and records the numbers in this story's `VERIFICATION.md`.
- `files:` already covers the delete path: the two bindings, their registrations in
  `command-core.mjs` and `assemble.mjs`, and the arbiter record that cites the knobs. The keep path
  writes a subset of them. An arch suite that pins tune and is not listed here is a contract gap,
  so report it rather than writing to it.
- Outsider check (SPEC): `aof work tune` either commits a proposal or no longer exists.
