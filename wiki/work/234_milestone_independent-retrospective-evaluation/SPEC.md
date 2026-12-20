---
type: milestone
number: 234
slug: independent-retrospective-evaluation
title: "A fresh evaluator proposes prevention from the evidence"
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-20
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
areas: [packages/work/src/guardrails, packages/execution/src/model-ask.mjs]
decisions: [independent retrospective evaluation, project guardrail review]
depends: [232]
---
# 234 · A fresh evaluator proposes prevention from the evidence

## Objective

An operator can ask a fresh evaluator to identify missed concerns and propose improvements
through the same process as human feedback. The operator can inspect why each proposal exists
and what would change if it were approved.

## Scope

- Offer an optional, bounded independent evaluation at retrospective time. Give it the
  objective, decisions, operator feedback, findings, relevant earlier lessons and evidence
  of which checks ran. Allow a linked incident report as evidence. Keep the originating
  session's interpretation distinguishable from observations.
- Examine cases where everything passed yet the operator intervened. Identify the faulty
  assumption, who owned it, why existing checks missed it and what would have exposed it
  earlier. Recognise recurrence across different roles, stages and lesson classifications.
- Prefer repairing an existing control, then a deterministic check, then targeted guidance
  or review. Explain the limits of each proposed check. Keep project policies local and
  flag transferable lessons for separate AOF review.
- Merge duplicate proposals while retaining attribution and dissent. A model opinion cannot
  overwrite an operator correction, approve its own change or alter its evaluation criteria.
  Show no findings, missing evidence and an incomplete evaluation as separate outcomes.
  Disabled evaluation adds no model calls.

**Demonstration.** Give the evaluator the library printing and archive download examples.
It should distinguish client ownership from evidence of interoperability and explain why
checking for a library logo cannot establish batch download support.
Use an unfamiliar integration and a sound comparison to check that it can also recommend
leaving a design alone.

**Outside this milestone.** Automatic adoption, training model weights and sending project
material to other repositories.

## Project trial for milestone 21 · 20 December 2026

Include the final verdict of an interrupted and resumed full gate exactly once.

## Project trial for milestone 20 · 19 December 2026

Include applicable approved launch guidance and its originating lesson in the evaluation of a completed full gate.

## Stories

- [ ] `00_story_evidence-packet` — Inspect the evidence before sharing it
- [x] `01_story_fresh-evaluation` — Ask a fresh evaluator for prevention
- [x] `02_story_proposal-review` — Review proposals without losing dissent

## Dependencies

`lessons-guide-agents` completes the set of proposal destinations for checks and guidance.

## Testing

Regression: targeted
Rationale: Cover every named consumer from 4d32a84c and the callers that assemble the command dynamically. The scan flagged the shared guardrail export and command inventory. Only the guardrail descriptor changed. Check the assembly, selected guidance, review history, journal, refusal paths and isolated provider through their owning suites. Cover both procedure sources, generated files and golden fixtures through installation, update and bundle controls. Validate work records through AOF. The startup and directory controls also bring in their own importers. Unresolved third-party UI and mesh imports are outside the changed paths.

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
- Suite: packages/core/test/planning-init.suite.mjs
- Suite: packages/core/test/practice-render-lane.suite.mjs
- Suite: packages/core/test/prompt-version.suite.mjs
- Suite: packages/core/test/prompt.suite.mjs
- Suite: packages/core/test/render-plan.suite.mjs
- Suite: packages/core/test/work-delegation.suite.mjs
- Suite: packages/core/test/work-init.suite.mjs
- Suite: packages/core/test/work-orchestrator.suite.mjs
- Suite: packages/core/test/work-update.suite.mjs
- Suite: packages/design-system/test/practice.suite.mjs
- Suite: packages/execution/test/model-ask.suite.mjs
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
- Suite: test/arch/command/acd-continue-builds-only.test.mjs
- Suite: test/arch/command/acd-declared-id-single-home.test.mjs
- Suite: test/arch/memory/acd-assets-spell-aof-memory.test.mjs
- Suite: test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs
- Suite: test/arch/memory/acd-recall-pick-is-injected.test.mjs
- Suite: test/arch/memory/acd-recall-pick-launch.test.mjs
- Suite: test/arch/memory/acd-recall-pick-single-home.test.mjs
- Suite: test/arch/planning/acd-planning-cowork-install-unconfirmed.test.mjs
- Suite: test/arch/planning/acd-planning-lock-isolation.test.mjs
- Suite: test/arch/practices/acd-design-system-practice.test.mjs
- Suite: test/arch/practices/acd-off-renders-no-practice-prose.test.mjs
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
- Suite: test/diagrams/plan-diagram-command.test.mjs
- Suite: test/examples/refine-discovery-beat.test.mjs
- Suite: test/golden/assets-apply.test.mjs
- Suite: test/golden/assets-clean.test.mjs
- Suite: test/golden/assets-merge.test.mjs
- Suite: test/golden/golden-harness.test.mjs
- Suite: test/golden/project-init.test.mjs
- Suite: test/golden/work-init.test.mjs
- Suite: test/golden/work-update.test.mjs
- Suite: test/loop/autonomous-shell-out-prompt.test.mjs
- Suite: test/loop/decision-challenge.test.mjs
- Suite: test/loop/plan/work-stop-resume.test.mjs
- Suite: test/memory/recall-pick-model.test.mjs
- Suite: test/testing/test-fix-rounds.test.mjs
- Suite: test/work/board-documents.test.mjs
- Suite: test/work/lifecycle/effective-decisions.test.mjs
- Suite: test/work/lifecycle/guidance-brief.test.mjs
- Suite: test/work/lifecycle/map-tests-command.test.mjs
- Suite: test/work/lifecycle/work-dispatch-lanes.test.mjs
- Suite: test/work/lifecycle/work-update-test-layout.test.mjs
- Suite: test/work/migrate-claude-command.test.mjs
- Suite: test/work/phase-brief-compile.test.mjs
- Suite: test/work/phase-brief-seams.test.mjs
- Suite: test/work/roundtrip-harness.test.mjs
- Suite: test/work/roundtrip-install-proof.test.mjs
- Suite: test/work/stream/work-promote-shows-candidates.test.mjs
- Suite: test/arch/command/acd-work-memory-routed.test.mjs
- Suite: test/arch/session/acd-launched-session-from-discord.test.mjs
- Suite: test/discord/discord-bot.test.mjs
- Suite: test/loop/drive-command-phase-drivers.test.mjs
- Suite: test/notify/notify-channels.test.mjs
- Suite: test/notify/notify-messaging.test.mjs
- Suite: test/testing/build-sea-recipe-guards.test.mjs
- Suite: test/testing/test-selection-replay.test.mjs
- Suite: test/work/stream/work-archive-is-a-move.test.mjs
