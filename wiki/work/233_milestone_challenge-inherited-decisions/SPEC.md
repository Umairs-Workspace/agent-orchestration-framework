---
type: milestone
number: 233
slug: challenge-inherited-decisions
title: "New evidence can reopen an accepted decision"
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-19
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
depends: [230]
---
# 233 · New evidence can reopen an accepted decision

## Objective

An executing agent that encounters evidence against an ADR can challenge it during
refinement, build or verification. The operator can see exactly which work is affected and
resolve the challenge without rewriting delivered history.

## Scope

- For consequential decisions, identify the assumption, supporting evidence and a concrete
  observation that would overturn it. Apply this to inherited choices when relied upon.
  Older decisions need no bulk rewrite.
- Give every role a way to report a conflict with the project objective, an approved principle
  or observed behaviour, even when no guardrail anticipated it. Cite the decision clause,
  counterexample, consequence and affected work. A reviewer may request evidence without
  declaring the design wrong.
- Reuse the independent decision review and operator questions from 230. A credible
  contradiction suspends reliance on the affected choice even when the ADR text is unchanged.
  Preserve unrelated work and existing attempt budgets. Check the same state on resume,
  direct build and acceptance.
- Let the operator retain the choice with evidence and a reason, or request a superseding
  decision. Reconcile affected contracts and checks before resuming. Preserve the original
  record and show the current applicable decision in later briefs and recall. A partial
  supersession leaves the other clauses in force.

**Demonstration.** Start with a clean review of a connector that calls a tool by its manifest
name. Supply a peer tool listing and a failed call that contradict that assumption. The agent
raises the conflict before proposing a change to the peer. Replace only the binding clause.
A fresh session sees server-level binding and the remaining client-neutrality requirements.
A peer that actually offers the agreed interface does not trigger a challenge.

**Outside this milestone.** Blanket re-review on every build, silent ADR edits and automatic
resolution of disputed product decisions.

## Project trial for milestone 20 · 19 December 2026

Check for unresolved contradictions before direct regression gate entry.

## Stories

- [ ] `00_story_record-challenges` — Record reliance and hold affected work
- [x] `01_story_review-contradictions` — Review a contradiction and ask the operator
- [x] `02_story_reconcile-clauses` — Publish the applicable clauses after reconciliation

## Dependencies

Milestone 230 supplies the independent reviewer, revision checks and operator resolution. A challenge can arise without any prior lesson.

## Testing

Regression: targeted
Rationale: Include every named consumer, importer, changed suite and control found from c70cd799. Add the public decision workflow, admission and resume paths, bounded briefs, memory replay, runtime assets, generated outputs, assembly and workspace checks. The scanner could not classify shared test registrations, inventory, versioned prompts, golden files or work records. The indexes only register the new suites. Assembly checks the inventory. The runtime, bundle and golden suites read the generated files. The new decision module is covered through the public commands, phase compiler and both recall backends. Work records are validated separately.

- Suite: packages/core/test/bundle-compose.suite.mjs
- Suite: packages/core/test/bundle-runtime-variants.suite.mjs
- Suite: packages/core/test/bundle.suite.mjs
- Suite: packages/core/test/codex-native-assets.suite.mjs
- Suite: packages/core/test/codex-ownership.suite.mjs
- Suite: packages/core/test/planning-init.suite.mjs
- Suite: packages/core/test/practice-render-lane.suite.mjs
- Suite: packages/core/test/prompt-version.suite.mjs
- Suite: packages/core/test/work-init.suite.mjs
- Suite: packages/core/test/work-update.suite.mjs
- Suite: packages/design-system/test/practice.suite.mjs
- Suite: packages/execution/test/runtime-session.suite.mjs
- Suite: packages/knowledge/test/engine.suite.mjs
- Suite: packages/knowledge/test/graphify-posture.suite.mjs
- Suite: packages/knowledge/test/memory-backend-config.suite.mjs
- Suite: packages/knowledge/test/memory-effectiveness.suite.mjs
- Suite: packages/knowledge/test/memory-meta-normalised.suite.mjs
- Suite: packages/knowledge/test/memory-recall-block.suite.mjs
- Suite: packages/knowledge/test/memory-recall-pick.suite.mjs
- Suite: packages/knowledge/test/memory-record-origin.suite.mjs
- Suite: packages/knowledge/test/memory-recurrence.suite.mjs
- Suite: packages/knowledge/test/memory-retrieval.suite.mjs
- Suite: packages/specification-by-example/test/operator-aware-beat.suite.mjs
- Suite: packages/work-loop/test/runtime/asks.suite.mjs
- Suite: packages/work-loop/test/runtime/phases.suite.mjs
- Suite: packages/work/test/guardrails.suite.mjs
- Suite: packages/work/test/lesson-meta-hold.suite.mjs
- Suite: packages/work/test/memory-effectiveness.suite.mjs
- Suite: packages/work/test/memory-vocabulary.suite.mjs
- Suite: test/arch/audit/acd-audit-reports-to-the-owner.test.mjs
- Suite: test/arch/audit/acd-auditor-taxonomy-additive.test.mjs
- Suite: test/arch/audit/acd-purity-is-external.test.mjs
- Suite: test/arch/bundle/acd-bundle-install-eol-pinned.test.mjs
- Suite: test/arch/bundle/acd-bundle-manifest-hashes.test.mjs
- Suite: test/arch/bundle/acd-bundle-membership.test.mjs
- Suite: test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs
- Suite: test/arch/bundle/acd-install-manifest-contract.test.mjs
- Suite: test/arch/command/acd-bundle-runtime-variants.test.mjs
- Suite: test/arch/command/acd-command-layer-imports-downward.test.mjs
- Suite: test/arch/command/acd-continue-builds-only.test.mjs
- Suite: test/arch/command/acd-declared-id-single-home.test.mjs
- Suite: test/arch/command/acd-prompt-gate-ladder-parity.test.mjs
- Suite: test/arch/examples/acd-settle-reads-the-transcript-store.test.mjs
- Suite: test/arch/graph/acd-code-graph-one-reader.test.mjs
- Suite: test/arch/graph/acd-graphify-backend-selection.test.mjs
- Suite: test/arch/graph/acd-graphify-backend-via-command.test.mjs
- Suite: test/arch/loop/acd-cap-exhaustion-returns-to-the-plan.test.mjs
- Suite: test/arch/loop/acd-clock-counts-attempts.test.mjs
- Suite: test/arch/loop/acd-lifecycle-verbs-own-stop-and-resume.test.mjs
- Suite: test/arch/loop/acd-loop-ask-answered-from-discord.test.mjs
- Suite: test/arch/loop/acd-loop-ask-reaches-every-face.test.mjs
- Suite: test/arch/loop/acd-loop-ask-single-home.test.mjs
- Suite: test/arch/loop/acd-loop-ask-waits-in-place.test.mjs
- Suite: test/arch/loop/acd-loop-cap-single-home.test.mjs
- Suite: test/arch/loop/acd-loop-concurrency-single-home.test.mjs
- Suite: test/arch/loop/acd-loop-family-boundary.test.mjs
- Suite: test/arch/loop/acd-loop-module-import-boundary.test.mjs
- Suite: test/arch/loop/acd-loop-narrates-in-flight.test.mjs
- Suite: test/arch/loop/acd-loop-probe-contract.test.mjs
- Suite: test/arch/loop/acd-loop-reads-the-plan.test.mjs
- Suite: test/arch/loop/acd-loop-stop-request-single-home.test.mjs
- Suite: test/arch/loop/acd-loop-stop-settles-the-run.test.mjs
- Suite: test/arch/memory/acd-assets-spell-aof-memory.test.mjs
- Suite: test/arch/memory/acd-auto-memory-source.test.mjs
- Suite: test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs
- Suite: test/arch/memory/acd-memory-backend-interface.test.mjs
- Suite: test/arch/memory/acd-memory-backend-selection.test.mjs
- Suite: test/arch/memory/acd-memory-derived-index.test.mjs
- Suite: test/arch/memory/acd-memory-index-never-on-mesh.test.mjs
- Suite: test/arch/memory/acd-memory-ranking.test.mjs
- Suite: test/arch/memory/acd-memory-recall-contract.test.mjs
- Suite: test/arch/memory/acd-recall-pick-single-home.test.mjs
- Suite: test/arch/mesh/acd-declarations-ride-the-one-data-command.test.mjs
- Suite: test/arch/planning/acd-one-promotion-engine.test.mjs
- Suite: test/arch/planning/acd-plan-restates-no-declared-path.test.mjs
- Suite: test/arch/planning/acd-planning-cowork-install-unconfirmed.test.mjs
- Suite: test/arch/planning/acd-planning-lock-isolation.test.mjs
- Suite: test/arch/planning/acd-promotion-creates-one-type.test.mjs
- Suite: test/arch/practices/acd-design-system-practice.test.mjs
- Suite: test/arch/practices/acd-off-renders-no-practice-prose.test.mjs
- Suite: test/arch/run/acd-outcome-single-index-seam.test.mjs
- Suite: test/arch/run/acd-progress-ledger-consumed.test.mjs
- Suite: test/arch/session/acd-session-driver-mesh-blind.test.mjs
- Suite: test/arch/session/acd-session-driver-single-home.test.mjs
- Suite: test/arch/store/acd-codex-output-ownership.test.mjs
- Suite: test/arch/testing/acd-git-fake-parity.test.mjs
- Suite: test/arch/testing/acd-golden-baselines-eol-pinned.test.mjs
- Suite: test/arch/testing/acd-test-record-one-writer.test.mjs
- Suite: test/arch/testing/acd-test-suite-registration.test.mjs
- Suite: test/arch/ui/acd-conformance-verdict-contract.test.mjs
- Suite: test/arch/ui/acd-design-conformance-bundled.test.mjs
- Suite: test/arch/ui/acd-design-role-split.test.mjs
- Suite: test/arch/ui/acd-render-lane-is-gated.test.mjs
- Suite: test/arch/work/acd-accept-runs-the-plan-gate.test.mjs
- Suite: test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs
- Suite: test/arch/work/acd-decision-challenges.test.mjs
- Suite: test/arch/work/acd-decision-review.test.mjs
- Suite: test/arch/work/acd-feature-parser-single-home.test.mjs
- Suite: test/arch/work/acd-guardrail-permission.test.mjs
- Suite: test/arch/work/acd-in-review-runs-the-ratchet.test.mjs
- Suite: test/arch/work/acd-memory-vocabulary-one-home.test.mjs
- Suite: test/arch/work/acd-next-walkers-exclude-archived.test.mjs
- Suite: test/arch/work/acd-number-null-safe.test.mjs
- Suite: test/arch/work/acd-phase-brief-bounded-in-writer.test.mjs
- Suite: test/arch/work/acd-phase-brief-single-bag.test.mjs
- Suite: test/arch/work/acd-phase-door-not-a-driver.test.mjs
- Suite: test/arch/work/acd-plan-written-only-by-assess.test.mjs
- Suite: test/arch/work/acd-renamed-commands-gone.test.mjs
- Suite: test/arch/work/acd-review-never-resumed.test.mjs
- Suite: test/arch/work/acd-verification-template-shape.test.mjs
- Suite: test/arch/work/acd-work-artifact-set-single-home.test.mjs
- Suite: test/audit/audit-command.test.mjs
- Suite: test/bundle/adapters.test.mjs
- Suite: test/bundle/bundle-architect-draws.test.mjs
- Suite: test/bundle/bundle-asset-manifest-complete.test.mjs
- Suite: test/bundle/continue-verify-autonomous-prose.test.mjs
- Suite: test/bundle/core-workspace.test.mjs
- Suite: test/bundle/refine-autonomous-prose.test.mjs
- Suite: test/bundle/yarn-installation.test.mjs
- Suite: test/command/application-assembly.test.mjs
- Suite: test/command/work-memory-command.test.mjs
- Suite: test/diagrams/plan-diagram-command.test.mjs
- Suite: test/examples/continue-door-examples.test.mjs
- Suite: test/examples/refine-discovery-beat.test.mjs
- Suite: test/golden/assets-apply.test.mjs
- Suite: test/golden/assets-clean.test.mjs
- Suite: test/golden/assets-merge.test.mjs
- Suite: test/golden/golden-harness.test.mjs
- Suite: test/golden/project-init.test.mjs
- Suite: test/golden/work-init.test.mjs
- Suite: test/golden/work-update.test.mjs
- Suite: test/grade/grade-payload-bounded-in-the-writer.test.mjs
- Suite: test/graph/graphify-backend-selection.test.mjs
- Suite: test/loop/autonomous-shell-out-prompt.test.mjs
- Suite: test/loop/decision-challenge.test.mjs
- Suite: test/loop/drive-command-phase-drivers.test.mjs
- Suite: test/loop/loop-bounds.test.mjs
- Suite: test/loop/loop-cap-exhaustion-carries-the-record.test.mjs
- Suite: test/loop/loop-command-refusals.test.mjs
- Suite: test/loop/loop-command-resume.test.mjs
- Suite: test/loop/loop-command-wave.test.mjs
- Suite: test/loop/loop-diag.test.mjs
- Suite: test/loop/plan/autonomous-is-gone.test.mjs
- Suite: test/loop/plan/continue-is-build.test.mjs
- Suite: test/loop/plan/loop-runs-the-plan.test.mjs
- Suite: test/loop/plan/work-start.test.mjs
- Suite: test/loop/plan/work-stop-resume.test.mjs
- Suite: test/loop/review-stays-cold.test.mjs
- Suite: test/loop/warm-start-local-drive.test.mjs
- Suite: test/loop/work-loop-phase-map.test.mjs
- Suite: test/memory/memory-indexing.test.mjs
- Suite: test/memory/memory-integration.test.mjs
- Suite: test/memory/memory-status.test.mjs
- Suite: test/memory/recall-replay.test.mjs
- Suite: test/memory/retrieval-eval.test.mjs
- Suite: test/run/outcome-index-any-item.test.mjs
- Suite: test/run/run-mint-session-attribution.test.mjs
- Suite: test/work/architecture-slice.test.mjs
- Suite: test/work/brief-carries-the-contract.test.mjs
- Suite: test/work/brief-pinned-to-the-stream.test.mjs
- Suite: test/work/lifecycle/effective-decisions.test.mjs
- Suite: test/work/lifecycle/guidance-brief.test.mjs
- Suite: test/work/lifecycle/map-tests-command.test.mjs
- Suite: test/work/lifecycle/work-dispatch-lanes.test.mjs
- Suite: test/work/lifecycle/work-memory-seam.test.mjs
- Suite: test/work/lifecycle/work-test-declared.test.mjs
- Suite: test/work/lifecycle/work-update-test-layout.test.mjs
- Suite: test/work/migrate-claude-command.test.mjs
- Suite: test/work/phase-brief-compile.test.mjs
- Suite: test/work/phase-brief-seams.test.mjs
- Suite: test/work/plan/accept-plan-gate.test.mjs
- Suite: test/work/plan/work-assess-range.test.mjs
- Suite: test/work/plan/work-assess.test.mjs
- Suite: test/work/record/work-story-span-scope.test.mjs
- Suite: test/work/roundtrip-harness.test.mjs
- Suite: test/work/roundtrip-install-proof.test.mjs
- Suite: test/work/story-context-contract.test.mjs
- Suite: test/work/stream/work-archive-is-a-move.test.mjs
- Suite: test/work/stream/work-promote-shows-candidates.test.mjs
- Suite: test/work/work-decisions.test.mjs
- Suite: test/work/work-item-status-lifecycle.test.mjs
