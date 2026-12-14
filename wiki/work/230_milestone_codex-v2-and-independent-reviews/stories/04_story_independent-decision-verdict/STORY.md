---
type: story
number: 04
slug: independent-decision-verdict
title: "A fresh reviewer challenges decisions on Claude or Codex"
parent: 230
status: in-review
owner: product-owner
created: 2026-12-12
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003, ADR-005, ADR-006, ADR-009]
depends: [00, 02, 03]
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/RESEARCH.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-003-identify-the-decisions-by-owner-and-content, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-005-resolve-the-reviewer-once, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-006-give-the-reviewer-a-separate-input-and-a-checked-report, packages/work/src/decision-review.mjs, packages/work/src/phase-brief-read.mjs, packages/work/src/phase-brief.mjs, packages/execution/src/runtime-selection.mjs, packages/execution/src/runtime-session.mjs, packages/execution/src/session-driver.mjs, packages/execution/src/codex-app-server.mjs, packages/work-loop/src/review-result.mjs, packages/acd/assets/v2/guides/reporting-bar.md, packages/core/src/work/bundle.mjs, packages/execution/test/fixtures/codex-app-server-v1.json, packages/contracts/src/loop-bounds.mjs, test/support/loop/code-review-fixture.mjs, test/support/runtime-loop/fixture.mjs, packages/execution/src/session-model.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/package.json, scripts/generate-bundle-manifest.mjs, test/arch/bundle/acd-bundle-membership.test.mjs, packages/work-loop/src/commands.mjs, packages/core/src/application/bindings/command-core.mjs, packages/work-loop/test/services.test.mjs, test/command/command-core-contract.test.mjs, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, packages/execution/test/driver.test.mjs, scripts/workspace-runtime-audit.json, packages/work-loop/src/decision-review/driver.mjs, packages/work-loop/src/decision-review/report.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/work-loop/src/child-drive.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/loop/child-drive.mjs, packages/core/src/application/bindings/run-store.mjs, packages/execution/src/runs.mjs, packages/acd/assets/bundle.json, packages/acd/assets/references/decision-review.md, packages/acd/assets/manifest.json, packages/core/test/prompt-version.suite.mjs, packages/work-loop/test/runtime/phases.suite.mjs, packages/execution/test/codex-app-server.suite.mjs, test/loop/review-stays-cold.test.mjs, test/arch/work/acd-review-never-resumed.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/yarn-installation.test.mjs, packages/execution/test/runs.test.mjs, packages/work/src/plan-store.mjs, test/loop/loop-command-refusals.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs, scripts/workspace-boundaries.mjs, packages/contracts/src/decision-record.mjs, packages/work/src/testing/record.mjs, test/loop/loop-command-probe.test.mjs, test/arch/bundle/acd-generated-stamp.test.mjs, packages/core/src/adapters.mjs, test/arch/work/acd-renamed-commands-gone.test.mjs, test/arch/session/acd-session-driver-mesh-blind.test.mjs, packages/work/src/identity.mjs, test/arch/work/acd-record-doc-map-one-home.test.mjs, packages/core/src/render-plan.mjs, packages/core/src/runtime-config.mjs, packages/core/src/opencode-hooks.mjs, packages/core/test/render-plan.suite.mjs, test/arch/bundle/acd-changelog-generated.test.mjs, packages/core/src/application/assemble.mjs, packages/core/src/application/bindings/commands/run-retry.mjs, packages/work/src/commands/run-retry.mjs, packages/mesh/src/commands/gate.mjs, packages/work-loop/src/decision-review/coordinator.mjs, .claude/aof/workflows/decision-review.md, .codex/aof/workflows/decision-review.md, .codex/aof/workflows/workflow-contract.md, .codex/aof/workflows/workflow-contract-v2.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, packages/core/src/work/bundle-manifest.mjs, packages/core/test/work-update.suite.mjs, test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs, packages/core/src/work/bundle-synthesis.mjs, test/arch/bundle/acd-bundle-manifest-hashes.test.mjs, packages/work/src/commands/run-start.mjs, test/arch/loop/acd-loop-ask-single-home.test.mjs, test/support/mesh-worker-terminal-fixture.mjs, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-009-separate-review-evidence-from-the-launch-prompt, packages/execution/src/claude-trust.mjs, packages/work/src/commands/resume.mjs, test/work/work-item-status-lifecycle.test.mjs, packages/execution/src/codex-process-environment.mjs, packages/work-loop/src/ask.mjs, packages/core/src/application/bindings/terminal-providers.mjs, packages/contracts/src/error.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/wave.mjs, packages/core/assets/hooks/run-heartbeat-enqueue.mjs, packages/execution/src/heartbeats.mjs, packages/core/src/aof-gitignore.mjs]
files: [packages/work-loop/src/commands.mjs, packages/core/src/application/bindings/command-core.mjs, packages/work-loop/test/services.test.mjs, test/command/command-core-contract.test.mjs, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, packages/execution/test/driver.test.mjs, scripts/workspace-runtime-audit.json, packages/work-loop/src/decision-review/driver.mjs, packages/work-loop/src/decision-review/report.mjs, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/work-loop/src/child-drive.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/loop/child-drive.mjs, packages/core/src/application/bindings/run-store.mjs, packages/execution/src/runs.mjs, packages/acd/assets/bundle.json, packages/acd/assets/references/decision-review.md, packages/acd/assets/manifest.json, packages/core/test/prompt-version.suite.mjs, packages/work-loop/test/runtime/phases.suite.mjs, packages/execution/test/codex-app-server.suite.mjs, test/loop/review-stays-cold.test.mjs, test/arch/work/acd-review-never-resumed.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/yarn-installation.test.mjs, test/golden/baselines/, packages/execution/test/runs.test.mjs, packages/execution/src/codex-app-server.mjs, packages/execution/src/session-driver.mjs, packages/work/src/plan-store.mjs, test/loop/loop-command-refusals.test.mjs, test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs, packages/core/src/adapters.mjs, test/arch/bundle/acd-generated-stamp.test.mjs, test/arch/work/acd-renamed-commands-gone.test.mjs, test/arch/session/acd-session-driver-mesh-blind.test.mjs, .claude/aof/workflows/decision-review.md, .codex/aof/workflows/decision-review.md, .codex/aof/workflows/workflow-contract.md, .codex/aof/workflows/workflow-contract-v2.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, packages/core/src/work/bundle.mjs, packages/work-loop/src/decision-review/coordinator.mjs, packages/work/src/commands/run-start.mjs, test/arch/loop/acd-loop-ask-single-home.test.mjs, test/support/mesh-worker-terminal-fixture.mjs, test/work/work-item-status-lifecycle.test.mjs]
---
# 04 · A fresh reviewer challenges decisions on Claude or Codex

## User story

As an architect responsible for a shared platform,
I want a reviewer outside my session to challenge the choices against the system's purpose and cite
evidence,
so that I can see when a reasonable local choice would make another client depend on the first.

## Tasks

- [x] `tasks/00_install-the-lens.feature` — Ship the evidence standard and test judgement on contrasting designs.
- [x] `tasks/01_start-a-fresh-session.feature` — Launch an independent reviewer with bounded inputs.
- [x] `tasks/02_check-the-report.feature` — Validate the verdict and preserve it on its own run.
- [x] `tasks/03_protect-the-subject.feature` — Reject edits and stale evidence before use.
- [x] `tasks/04_inherit-review-selection.feature` — Launch a Codex reviewer with omitted settings.
- [x] `tasks/05_recognise-the-installed-workflow.feature` — Preserve managed workflow detection on install and update.
- [x] `tasks/06_recognise-drive-phases.feature` — Verify the complete list of drive phases.
- [x] `tasks/07_bound-worker-dependencies.feature` — Check worker dependencies after review integration.
- [x] `tasks/08_use-owner-record.feature` — Read the decision owner through the shared record mapping.
- [x] `tasks/09_mark-the-reviewer-as-automated.feature` — Launch the decision reviewer with its run identity so it cannot pass as the operator.
- [x] `tasks/10_trust-the-reviewer-checkout.feature` — Prepare the reviewer's checkout for Claude as the code drive does.
- [x] `tasks/11_review-a-realistic-decision-set.feature` — Review a decision set larger than one phase brief (after refine supersedes ADR-006's size bound).
- [x] `tasks/12_reject-uncoordinated-reviews.feature` — Reject uncoordinated review runs and preserve unresolved findings.
- [x] `tasks/13_allow-review-heartbeats.feature` — Distinguish liveness events for this run from edits to work records.
- [x] `tasks/14_exclude-session-metadata.feature` — Exclude private context from earlier decisions.
- [x] `tasks/15_protect-ignored-work.feature` — Protect ignored work records and local settings.
- [x] `tasks/16_require-coordinator-launch.feature` — Reserve the launch for the coordinator holding the lock.
- [x] `tasks/17_reject-duplicate-fields.feature` — Reject ambiguous decision reports.
- [x] `tasks/18_admit-only-approved-history.feature` — Admit only earlier decision registers as history and code as sources.

## Notes

Own the installed lens, input isolation, actual launch and checked report. Keep the v1 install
self-contained. Test report substitution, an edit to a decision under the work directory and a
missing result. Verify on both runtimes with captured launches. Keep the unfamiliar case and its
sound comparison outside the shipped lens. A simulated clean report cannot establish judgement
quality.
