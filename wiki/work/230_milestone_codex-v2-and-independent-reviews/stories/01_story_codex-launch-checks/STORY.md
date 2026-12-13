---
type: story
number: 01
slug: codex-launch-checks
title: "Codex launches with the helper settings and assets it validated"
parent: 230
status: in-review
owner: product-owner
created: 2026-12-12
updated: 2026-12-13
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: []
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/RESEARCH.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-002-use-one-effective-codex-configuration, packages/contracts/src/agent-mode.mjs, packages/execution/src/session-model.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/core/src/adapters.mjs, packages/core/src/work/bundle-runtime.mjs, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/v2/references/workflow-contract-v2.md, wiki/work/227_milestone_codex-prompt-v2/VERIFICATION.md#22701-accepted-with-a-measured-capability-limit, packages/execution/src/runtime-selection.mjs, packages/core/src/work/bundle.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/manifest.json, wiki/planning/work-prompts-v2/prompt-version-2.md, packages/core/test/codex-native-assets.suite.mjs, packages/core/test/prompt-version.suite.mjs, packages/work-loop/test/runtime/phases.suite.mjs, packages/execution/test/runtime-selection.suite.mjs, test/arch/bundle/acd-bundle-membership.test.mjs, scripts/workspace-runtime-audit.json, test/command/config-inspect.test.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/work-loop/src/commands/start.mjs, packages/work-loop/src/plan-steps.mjs, packages/core/src/work/bundle-manifest.mjs, scripts/generate-bundle-manifest.mjs, test/arch/bundle/acd-bundle-manifest-hashes.test.mjs, test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs, packages/work-loop/src/wave.mjs, test/bundle/yarn-installation.test.mjs, test/loop/loop-command-wave.test.mjs, .aof/guides/delegation.md, .aof/aof.lock.json, packages/work-loop/src/commands/loop.mjs, packages/work-loop/package.json, test/loop/loop-command-refusals.test.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/loop/wave.mjs]
files: [packages/execution/src/runtime-selection.mjs, packages/core/src/work/bundle.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/manifest.json, wiki/planning/work-prompts-v2/prompt-version-2.md, packages/core/test/codex-native-assets.suite.mjs, packages/core/test/prompt-version.suite.mjs, packages/work-loop/test/runtime/phases.suite.mjs, packages/execution/test/runtime-selection.suite.mjs, test/arch/bundle/acd-bundle-membership.test.mjs, scripts/workspace-runtime-audit.json, test/command/config-inspect.test.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/wave.mjs, test/bundle/yarn-installation.test.mjs, test/loop/loop-command-wave.test.mjs, .aof/guides/delegation.md, .aof/aof.lock.json, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/commands/loop.mjs, packages/core/src/application/bindings/loop/wave.mjs, packages/work-loop/src/plan-steps.mjs, test/loop/loop-command-refusals.test.mjs]
---
# 01 · Codex launches with the helper settings and assets it validated

## User story

As an operator configuring Codex v2,
I want the four driven skills to honour the displayed helper fallback and identify a broken
installation before launch,
so that a harmless alias cannot block the whole loop and I can repair a mixed checkout before
spending a turn.

## Tasks

- [x] `tasks/00_resolve-helper-pins.feature` — Keep inspection, rendering and launch consistent for both helper tiers.
- [x] `tasks/01_check-installed-assets.feature` — Check the selected phase in the checkout that will run it.
- [x] `tasks/02_describe-launcher-limits.feature` — Explain named profiles and the limits of model evidence.

## Notes

Exercise validation, rendering, the driven catalogue and direct and resumed preflight together.
Include a valid second tier and a genuinely unknown native ID. Check both versions with a real
installed fixture. Document launcher limits in the shared delegation guide and operator guide.
Leave the existing interactive review label intact.

The alias and missing contract regressions trace to [R2](../../RESEARCH.md#r2--rendering-and-executing-use-different-inputs).
