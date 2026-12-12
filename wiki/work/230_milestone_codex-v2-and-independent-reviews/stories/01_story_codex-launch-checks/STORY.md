---
type: story
number: 01
slug: codex-launch-checks
title: "Codex launches with the helper settings and assets it validated"
parent: 230
status: not-started
owner: product-owner
created: 2026-12-12
updated: 2026-12-12
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: []
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/RESEARCH.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-002-use-one-effective-codex-configuration, packages/contracts/src/agent-mode.mjs, packages/execution/src/session-model.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/core/src/adapters.mjs, packages/core/src/work/bundle-runtime.mjs, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/v2/references/workflow-contract-v2.md, wiki/work/227_milestone_codex-prompt-v2/VERIFICATION.md#22701-accepted-with-a-measured-capability-limit, packages/execution/src/runtime-selection.mjs, packages/core/src/work/bundle.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/manifest.json, wiki/planning/work-prompts-v2/prompt-version-2.md, packages/core/test/codex-native-assets.suite.mjs, packages/core/test/prompt-version.suite.mjs, packages/work-loop/test/runtime/phases.suite.mjs, packages/execution/test/runtime-selection.suite.mjs, test/arch/bundle/acd-bundle-membership.test.mjs, scripts/workspace-runtime-audit.json, test/command/config-inspect.test.mjs]
files: [packages/execution/src/runtime-selection.mjs, packages/core/src/work/bundle.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/manifest.json, wiki/planning/work-prompts-v2/prompt-version-2.md, packages/core/test/codex-native-assets.suite.mjs, packages/core/test/prompt-version.suite.mjs, packages/work-loop/test/runtime/phases.suite.mjs, packages/execution/test/runtime-selection.suite.mjs, test/arch/bundle/acd-bundle-membership.test.mjs, scripts/workspace-runtime-audit.json, test/command/config-inspect.test.mjs]
---
# 01 · Codex launches with the helper settings and assets it validated

## User story

As an operator configuring Codex v2,
I want the four driven skills to honour the displayed helper fallback and identify a broken
installation before launch,
so that a harmless alias cannot block the whole loop and I can repair a mixed checkout before
spending a turn.

## Tasks

To be authored at the story Contract stage.

## Notes

Exercise validation, rendering, the driven catalogue and direct and resumed preflight together.
Include a valid second tier and a genuinely unknown native ID. Check both versions with a real
installed fixture. Document launcher limits in the shared delegation guide and operator guide.
Leave the existing interactive review label intact.
