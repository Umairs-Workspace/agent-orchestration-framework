---
type: story
number: 01
slug: native-helper-models
title: "Codex build helpers honour native tier models"
parent: 227
status: done
owner: product-owner
created: 2026-12-08
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
reads: [wiki/work/227_milestone_codex-prompt-v2/ARCHITECTURE.md#adr-003-bind-helper-models-in-the-named-agent-definitions, wiki/work/227_milestone_codex-prompt-v2/RESEARCH.md, packages/core/src/adapters.mjs, packages/execution/src/runtime-selection.mjs, packages/execution/src/codex-app-server.mjs, packages/core/src/work/orchestrator.mjs, packages/contracts/src/agent-mode.mjs, packages/acd/assets/v2/agents/aof-helper-light.md, packages/acd/assets/v2/agents/aof-helper-standard.md, packages/core/test/bundle-model-map.suite.mjs, packages/core/test/support/assets-services.mjs, packages/core/src/model.mjs, packages/core/src/work/bundle.mjs, packages/core/src/adapter-warnings.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/core/test/codex-native-assets.suite.mjs, packages/core/test/adapter-warnings.suite.mjs]
files: [packages/core/src/model.mjs, packages/core/src/work/bundle.mjs, packages/core/src/adapter-warnings.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/core/test/codex-native-assets.suite.mjs, packages/core/test/adapter-warnings.suite.mjs]
---
# 01 · Codex build helpers honour native tier models

## User story

As an operator assigning models to light and standard build work, I want each installed Codex helper to use its native tier pin and a diagnostic for an incompatible alias, so I can predict which model will do the work.

## Tasks

- [x] [00 · Pin the named build tiers](tasks/00_pin-the-named-build-tiers.feature)
- [x] [01 · Report incompatible tier pins](tasks/01_report-incompatible-tier-pins.feature)
- [x] [02 · Verify the driven spawn surface](tasks/02_verify-the-driven-spawn-surface.feature)

## Notes

Check both generated TOMLs and the operator-facing project validation result. Include conflicting legacy/native settings, no native pin, a valid native pin and a Claude alias in the Codex tier map. Preserve v1 validation and rendering. Reuse projection and warning paths that already work. During manual verification record the actual driven spawn-tool schema and whether it offers a per-call model, separately from model/list. A named tier must remain usable wherever the launcher can select that agent without a per-call override.

## Accept decision

Accepted on 2026-12-09. The native rendering and diagnostic cases passed. The driven turn supplied E6’s observed capability limit. See the milestone verification record.
