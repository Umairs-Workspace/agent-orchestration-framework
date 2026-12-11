---
type: story
number: 04
slug: tune-earns-its-place-or-goes
title: "Tune and the acceptor commit a proposal or are removed"
parent: 228
status: in-review
owner: product-owner
created: 2026-12-09
updated: 2026-12-11
schema: 1
aofVersion: 0.1.0
adrs: [ADR-005]
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-005-keep-tune-and-the-acceptor-only-if-a-wired-proposal-can-commit-the-test-is-fixed-here, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/RESEARCH.md, packages/contracts/src/loop-bounds.mjs, packages/work/src/acceptor/admissibility.mjs, packages/work/src/acceptor/ledger.mjs, packages/work/src/acceptor/rule.mjs, packages/work/src/acceptor/source-units.mjs, packages/work/src/tune/distance.mjs, packages/work/src/tune/provenance.mjs, packages/work/src/harness-transitions.mjs, packages/work/src/counters.mjs]
files: [packages/work/src/commands/tune.mjs, packages/work/src/commands/acceptor.mjs, packages/work/src/tune/, packages/work/src/acceptor/, packages/work/src/acceptor/admissibility.mjs, packages/work/src/acceptor/rule.mjs, packages/work/src/acceptor/source-units.mjs, packages/work/src/tune/distance.mjs, packages/work/src/tune/provenance.mjs, packages/work/package.json, packages/core/src/application/bindings/work-tune/, packages/core/src/application/bindings/work-acceptor/, packages/work/test/tune.test.mjs, packages/work/test/source-units.test.mjs, packages/work/test/audit-faces.test.mjs, test/planning/tune-command.test.mjs, test/planning/tune-corpus.test.mjs, test/grade/acceptor-command.test.mjs, test/grade/acceptor-admissibility.test.mjs, test/arch/planning/acd-tune-carries-no-second-rule.test.mjs, test/arch/planning/acd-tune-writes-nothing.test.mjs, test/arch/work/acd-report-only-is-the-default.test.mjs, test/command/command-core-contract.test.mjs, test/fixtures/application/command-inventory.json, packages/acd/assets/commands/verify.md, packages/core/src/application/bindings/commands/tune.mjs, packages/core/src/application/bindings/commands/acceptor.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/assemble.mjs, packages/acd/assets/loops/speed-thoroughness-autonomy.md, packages/work/test/tune-distance.suite.mjs, packages/work/test/tune-formation.suite.mjs, packages/work/test/tune-provenance.suite.mjs, packages/work/test/acceptor.test.mjs, packages/work/test/acceptor-ledger.suite.mjs, packages/work/test/acceptor-rule.suite.mjs, packages/work/test/support/acceptor-services.mjs, packages/work/test/index.mjs, packages/knowledge/test/memory-meta-normalised.suite.mjs, test/planning/tune-verdict-surface.test.mjs, test/planning/index.mjs, test/grade/acceptor-observations.test.mjs, test/grade/harness-ruling-seam.test.mjs, test/grade/index.mjs, test/arch/planning/acd-candidate-formation-is-lossless.test.mjs, test/arch/planning/acd-distance-to-live-is-computed.test.mjs, test/arch/planning/acd-one-promotion-engine.test.mjs, test/arch/planning/acd-per-knob-sizing.test.mjs, test/arch/planning/acd-proposal-provenance-resolves.test.mjs, test/arch/planning/acd-tunable-set-is-the-registry.test.mjs, test/arch/planning/acd-tune-corpus-declares-its-reads.test.mjs, test/arch/planning/acd-tune-is-non-vacuous-over-this-repo.test.mjs, test/arch/planning/index.mjs, test/arch/grade/acd-acceptance-horizon-single-predicate.test.mjs, test/arch/grade/acd-acceptor-ledger-accrues-across-epochs.test.mjs, test/arch/grade/acd-acceptor-rule-is-one-object.test.mjs, test/arch/grade/acd-criterion-frozen-in-epoch.test.mjs, test/arch/grade/acd-harness-ruling-ledgered.test.mjs, test/arch/grade/acd-trial-metric-declared.test.mjs, test/arch/grade/index.mjs, test/arch/audit/acd-observation-census-filtered.test.mjs, test/arch/audit/acd-purity-is-external.test.mjs, test/arch/loop/acd-dwell-gates-reversion-only.test.mjs, test/arch/loop/acd-loop-cap-single-home.test.mjs, test/arch/loop/acd-loop-record-never-gates.test.mjs, test/arch/loop/acd-trigger-holds-no-clock.test.mjs, test/arch/run/acd-progress-ledger-consumed.test.mjs, test/arch/work/acd-work-root-one-enumerator.test.mjs, test/arch/work/acd-work-item-store-boundary.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/arch/command/acd-effects-ledger.test.mjs, test/arch/command/acd-cited-path-resolves.test.mjs, test/arch/session/acd-session-driver-mesh-blind.test.mjs, test/arch/memory/fixtures/recurrence-pairs.json, test/support/module-family.mjs, test/bundle/yarn-installation.test.mjs, test/work/stream/work-backlog-archive-enumerate.test.mjs, .agents/skills/aof-verify/SKILL.md, .agents/skills/aof-verify/agents/openai.yaml, .agents/skills/aof-verify/procedure.md, .claude/commands/aof/verify.md, .codex/aof/workflows/workflow-contract.md, .opencode/commands/aof/verify.md, packages/acd/assets/manifest.json]
---
# 04 · Tune and the acceptor commit a proposal or are removed

## User story

As a maintainer of aof's controls,
I want tune and the acceptor either to commit a real proposal or to be gone,
so that the control layer carries no verb that reports 60 proposals and can commit none of them.

## Tasks

- [x] [00 · Measure and record the verdict](tasks/00_measure-and-record-the-verdict.feature)
- [x] [01 · The command surface follows the verdict](tasks/01_the-command-surface-follows-the-verdict.feature)

## Notes

- Measured at refine (RESEARCH R7): 57 of 60 proposals are `story-sizing` with no target. The one
  knob proposal is blocked because its knob is unset. All 60 carry `accepted-items-absent`.
- ADR-005 fixed the wiring (retire `story-sizing`, and hand each knob its resolved value) and the
  keep-or-delete test, before anyone builds. The Contract carries both outcomes as rules, and the
  build applies exactly one and records the numbers in this story's `VERIFICATION.md`.
- At Contract (2026-12-10, 228/04 Q1) the operator dropped the wiring. It cannot unblock the one
  knob proposal (ADR-005 amendment), so the build measures tune as it stands and applies the verdict.
- `files:` already covers the delete path: the two bindings, their registrations in
  `command-core.mjs` and `assemble.mjs`, and the arbiter record that cites the knobs. The keep path
  writes a subset of them. An arch suite that pins tune and is not listed here is a contract gap,
  so report it rather than writing to it.
- Outsider check (SPEC): `aof work tune` either commits a proposal or no longer exists.
