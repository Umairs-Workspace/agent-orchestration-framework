---
type: milestone
number: 235
slug: guardrail-effectiveness
title: "The operator can tell whether a guardrail still works"
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-21
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
depends: [234, 233]
---
# 235 · The operator can tell whether a guardrail still works

## Objective

An operator can see which approved guardrails prevented a repeat, which missed one and
which obstructed legitimate work. The operator can repair, narrow or retire a guardrail
without losing the evidence that motivated it.

## Scope

- Replay a failure and a legitimate comparison against the same baseline with and without
  the guardrail. Withhold the later incident report, remedy and expected answers from the
  executing model. Keep unfamiliar comparisons out of the shipped instructions.
- For executable checks, record the failing and passing examples and verify the runner still
  selects the check. For guidance, compare actual decisions on Claude and Codex over repeated
  trials. Report misses, false alarms, inconclusive trials and added cost. Distinguish
  delivery of an instruction from a change in behaviour.
- When a failure recurs, show whether the control was absent, skipped, ineffective or
  overridden. Propose a repair before creating another rule. Detect missing targets and
  stale generated output. Restore recall eligibility when a promotion no longer protects
  the work, including a missing rule for just one runtime.
- Let the operator compare revisions, approve a narrower replacement, retire a rule or
  roll it back. Keep the original lesson and prior results. Protect evaluation cases and
  acceptance criteria from edits by the proposal author during comparison.

**Demonstration.** Remove an installed rule, bypass a test registration and introduce a
legitimate client-owned adapter. Diagnose each separately. Replay the stale ADR case after
a correction. Show whether the next session actually changes course. An inconclusive result
must remain visible.

**Outside this milestone.** Automatic changes to project standards, global rollout and
an approval policy based solely on model scores.

## Project trial for milestone 22 · 21 December 2026

Keep a recurrence, a delivered warning and a demonstrated prevention distinct.

## Project trial for milestone 20 · 19 December 2026

Keep delivered guidance eligible for recall until a paired replay demonstrates prevention on both runtimes.

## Stories

- [ ] `00_story_protection-health` — Find a lapse in protection
- [ ] `01_story_paired-replay` — Measure the effect on a failure and a legitimate comparison
- [x] `02_story_revision-review` — Compare, narrow and retire a guardrail

## Dependencies

`independent-retrospective-evaluation` supplies the evaluated proposals. `challenge-inherited-decisions` supplies evidence of decisions retained or superseded.

## Testing

Regression: targeted
Rationale: Include every directly traced suite since b59230ad and the dynamic command assembly, bundle and installation paths behind the shared guardrail export and command inventory. The only descriptor change is the guardrail command. Cover knowledge, live block recall and the slow recall replay, decision settlement, the project runner, both runtime renderers, golden outputs, provider boundaries and the controls that check them. The committed 406 resume change needed an audit digest update. Include its resume tests and the additional configuration inspection consumer of the audit. AOF validates the work records. The changes do not reach UI components or alter unrelated command descriptors.

- Suite: packages/core/test/bundle-compose.suite.mjs
- Suite: packages/core/test/bundle-model-map.suite.mjs
- Suite: packages/core/test/bundle-runtime-variants.suite.mjs
- Suite: packages/core/test/bundle-spike-chore-membership.suite.mjs
- Suite: packages/core/test/bundle.suite.mjs
- Suite: packages/core/test/catalog.suite.mjs
- Suite: packages/core/test/codex-native-assets.suite.mjs
- Suite: packages/core/test/codex-ownership.suite.mjs
- Suite: packages/core/test/frozen-set-compiled.suite.mjs
- Suite: packages/core/test/hyperagent-runtime.suite.mjs
- Suite: packages/core/test/practice-render-lane.suite.mjs
- Suite: packages/core/test/prompt-version.suite.mjs
- Suite: packages/core/test/prompt.suite.mjs
- Suite: packages/core/test/render-plan.suite.mjs
- Suite: packages/core/test/work-delegation.suite.mjs
- Suite: packages/core/test/work-init.suite.mjs
- Suite: packages/core/test/work-orchestrator.suite.mjs
- Suite: packages/core/test/work-update.suite.mjs
- Suite: packages/execution/test/model-ask.suite.mjs
- Suite: packages/knowledge/test/claude-auto-memory.suite.mjs
- Suite: packages/knowledge/test/gap-carries-discharge.suite.mjs
- Suite: packages/knowledge/test/graphify-posture.suite.mjs
- Suite: packages/knowledge/test/memory-backend-config.suite.mjs
- Suite: packages/knowledge/test/memory-effectiveness.suite.mjs
- Suite: packages/knowledge/test/memory-hooks-inert.suite.mjs
- Suite: packages/knowledge/test/memory-meta-normalised.suite.mjs
- Suite: packages/knowledge/test/memory-recall-block.suite.mjs
- Suite: packages/knowledge/test/memory-recall-pick.suite.mjs
- Suite: packages/knowledge/test/memory-record-origin.suite.mjs
- Suite: packages/knowledge/test/memory-recurrence.suite.mjs
- Suite: packages/knowledge/test/scope-flags-fields-agree.suite.mjs
- Suite: packages/work/test/guardrails.suite.mjs
- Suite: packages/work/test/memory-vocabulary.suite.mjs
- Suite: test/arch/bundle/acd-artifact-sync-hook-derivation-free.test.mjs
- Suite: test/arch/bundle/acd-bundle-install-eol-pinned.test.mjs
- Suite: test/arch/bundle/acd-bundle-location.test.mjs
- Suite: test/arch/bundle/acd-bundle-manifest-hashes.test.mjs
- Suite: test/arch/bundle/acd-bundle-membership.test.mjs
- Suite: test/arch/bundle/acd-capability-delegation.test.mjs
- Suite: test/arch/bundle/acd-capability-gap-cites-a-code-span.test.mjs
- Suite: test/arch/bundle/acd-changelog-generated.test.mjs
- Suite: test/arch/bundle/acd-claude-settings-co-authored.test.mjs
- Suite: test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs
- Suite: test/arch/bundle/acd-frozen-set-compiled.test.mjs
- Suite: test/arch/bundle/acd-frozen-set-tamper-coded.test.mjs
- Suite: test/arch/bundle/acd-generated-stamp.test.mjs
- Suite: test/arch/bundle/acd-hook-rule-detects-never-writes.test.mjs
- Suite: test/arch/bundle/acd-install-manifest-contract.test.mjs
- Suite: test/arch/bundle/acd-managed-hook-not-duplicated.test.mjs
- Suite: test/arch/bundle/acd-npx-lane-preserved.test.mjs
- Suite: test/arch/bundle/acd-provider-neutral-registry.test.mjs
- Suite: test/arch/bundle/acd-reconstructed-marker-expressible.test.mjs
- Suite: test/arch/bundle/acd-runs-eol-pinned.test.mjs
- Suite: test/arch/bundle/acd-sea-safe-asset-base.test.mjs
- Suite: test/arch/bundle/acd-upgrade-engine-blast-radius.test.mjs
- Suite: test/arch/bundle/acd-upgrade-idempotent.test.mjs
- Suite: test/arch/command/acd-cli-entry-executes.test.mjs
- Suite: test/arch/command/acd-declared-id-single-home.test.mjs
- Suite: test/arch/command/acd-work-memory-routed.test.mjs
- Suite: test/arch/graph/acd-graphify-backend-selection.test.mjs
- Suite: test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs
- Suite: test/arch/memory/acd-memory-backend-selection.test.mjs
- Suite: test/arch/memory/acd-memory-config-one-reader.test.mjs
- Suite: test/arch/memory/acd-memory-layer-map-total.test.mjs
- Suite: test/arch/memory/acd-memory-recall-contract.test.mjs
- Suite: test/arch/memory/acd-recall-pick-is-injected.test.mjs
- Suite: test/arch/memory/acd-recall-pick-launch.test.mjs
- Suite: test/arch/memory/acd-recall-pick-single-home.test.mjs
- Suite: test/arch/session/acd-launched-session-from-discord.test.mjs
- Suite: test/arch/session/acd-session-driver-mesh-blind.test.mjs
- Suite: test/arch/store/acd-codex-output-ownership.test.mjs
- Suite: test/arch/testing/acd-golden-baselines-eol-pinned.test.mjs
- Suite: test/arch/testing/acd-golden-baselines-written-by-the-script.test.mjs
- Suite: test/arch/testing/acd-one-selector-one-changed-set.test.mjs
- Suite: test/arch/testing/acd-source-directory-budget.test.mjs
- Suite: test/arch/testing/acd-test-command-reports-not-decides.test.mjs
- Suite: test/arch/testing/acd-test-selection-reads-no-graph.test.mjs
- Suite: test/arch/work/acd-guardrail-permission.test.mjs
- Suite: test/arch/work/acd-guidance-approval.test.mjs
- Suite: test/arch/work/acd-memory-vocabulary-one-home.test.mjs
- Suite: test/arch/work/acd-work-stream-golden-boundary.test.mjs
- Suite: test/bundle/core-workspace.test.mjs
- Suite: test/bundle/guidance-rules.test.mjs
- Suite: test/bundle/yarn-installation.test.mjs
- Suite: test/command/application-assembly.test.mjs
- Suite: test/command/config-inspect.test.mjs
- Suite: test/discord/discord-bot.test.mjs
- Suite: test/golden/assets-apply.test.mjs
- Suite: test/golden/assets-clean.test.mjs
- Suite: test/golden/assets-merge.test.mjs
- Suite: test/golden/golden-harness.test.mjs
- Suite: test/golden/work-init.test.mjs
- Suite: test/golden/work-update.test.mjs
- Suite: test/loop/autonomous-shell-out-prompt.test.mjs
- Suite: test/loop/decision-challenge.test.mjs
- Suite: test/loop/drive-command-phase-drivers.test.mjs
- Suite: test/loop/loop-command-resume.test.mjs
- Suite: test/loop/plan/work-stop-resume.test.mjs
- Suite: test/memory/recall-pick-model.test.mjs
- Suite: test/memory/recall-replay.test.mjs
- Suite: test/notify/notify-channels.test.mjs
- Suite: test/notify/notify-messaging.test.mjs
- Suite: test/testing/test-fix-rounds.test.mjs
- Suite: test/testing/test-selection-replay.test.mjs
- Suite: test/work/board-documents.test.mjs
- Suite: test/work/lifecycle/effective-decisions.test.mjs
- Suite: test/work/lifecycle/guidance-brief.test.mjs
- Suite: test/work/lifecycle/work-dispatch-lanes.test.mjs
- Suite: test/work/lifecycle/work-memory-seam.test.mjs
- Suite: test/work/lifecycle/work-update-test-layout.test.mjs
- Suite: test/work/phase-brief-compile.test.mjs
- Suite: test/work/phase-brief-seams.test.mjs
- Suite: test/work/stream/work-archive-is-a-move.test.mjs
- Suite: test/work/stream/work-promote-shows-candidates.test.mjs
