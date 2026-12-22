---
type: milestone
number: 232
slug: lessons-guide-agents
title: "Relevant lessons reach Claude and Codex before they decide"
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-21
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
depends: [231, 229]
---
# 232 · Relevant lessons reach Claude and Codex before they decide

## Objective

An operator can approve guidance for a concern that a code check cannot fully settle.
The next relevant session receives the lesson before making the decision, even when its
memory query, role or starting directory would have missed it.

## Scope

- Extend the same proposal and approval process to project rules, review questions and
  evidence requirements. Record which part is mechanically checked and which part needs
  judgement. Allow a test and guidance to cover different parts of one lesson.
- Match by the decision being made, affected areas and work phase. Reassess when refinement
  discovers a new boundary. Explain each match in the plan or phase brief. Keep unrelated
  work free of extra instructions and model calls.
- Render the existing AOF rule asset for Claude Code and Codex. Preserve operator-authored
  files and report any loss of path specificity. In AOF-driven sessions supply applicable
  guidance directly to the responsible phase, including a root-launched Codex session.
  Avoid duplicating the same instruction in the brief.
- When independent evidence is required, capture its source and the claim it supports.
  AOF can check that the evidence was supplied. The reviewer judges whether it supports
  the claim. Missing evidence must remain visible on resume and direct execution.

**Demonstration.** Use a fictional archive download contract as a `mistake` owned by the
architect. In a new integration story on both runtimes, show that it reaches the architect
before drafting an ADR and the developer before replacing a connector. A fixture copied
from our own manifest cannot demonstrate how the peer behaves. A peer implementation or
observed interaction can. An unrelated documentation change receives no such instruction.

**Outside this milestone.** Reopening a disputed ADR, changing runtime permissions and
turning a single connector’s implementation choices into universal AOF rules.

## Project trial for milestone 22 · 21 December 2026

Before editing a story, surface earlier build mistakes and near misses tied to files the story will change.

## Project trial for milestone 21 · 20 December 2026

Put the fitness register check and the batch content check in the installed procedures.

## Project trial for milestone 20 · 19 December 2026

Include approved launch guidance when verifying a milestone whose product scope omits the test infrastructure.

## Stories

- [ ] `00_story_approve-guidance` — Review guidance alongside a project check
- [ ] `01_story_render-project-rules` — Apply the approved rule to Claude and Codex
- [ ] `02_story_deliver-at-decision` — Carry the lesson and evidence to the next decision

## Dependencies

`lessons-become-checks` supplies the approved project guardrails. Milestone 229 supplies assessment and the execution plan.

## Testing

Regression: targeted
Rationale: Exercise all three controls, the original guardrail workflow, both runtime adapters, project loading and ownership, generated assets, prompt variants, session and mesh delivery, direct entry, status, resume and command registration. The shared application bindings reach much of the suite through the registry. The new behaviour is confined to approved local guidance and the listed consumers. The runner, persistence of mechanical controls, provider APIs and UI are unchanged.

- Suite: packages/core/test/bundle-runtime-variants.suite.mjs
- Suite: packages/core/test/codex-native-assets.suite.mjs
- Suite: packages/core/test/codex-ownership.suite.mjs
- Suite: packages/core/test/render-plan.suite.mjs
- Suite: packages/core/test/workspace.suite.mjs
- Suite: packages/work-loop/test/runtime/phases.suite.mjs
- Suite: packages/work/test/guardrails.suite.mjs
- Suite: test/arch/bundle/acd-bundle-manifest-hashes.test.mjs
- Suite: test/arch/bundle/acd-bundle-membership.test.mjs
- Suite: test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs
- Suite: test/arch/command/acd-bundle-runtime-variants.test.mjs
- Suite: test/arch/command/acd-command-layer-imports-downward.test.mjs
- Suite: test/arch/command/acd-continue-builds-only.test.mjs
- Suite: test/arch/command/acd-declared-id-single-home.test.mjs
- Suite: test/arch/loop/acd-loop-module-import-boundary.test.mjs
- Suite: test/arch/memory/acd-assets-spell-aof-memory.test.mjs
- Suite: test/arch/session/acd-session-driver-mesh-blind.test.mjs
- Suite: test/arch/session/acd-session-driver-single-home.test.mjs
- Suite: test/arch/store/acd-codex-output-ownership.test.mjs
- Suite: test/arch/testing/acd-test-suite-registration.test.mjs
- Suite: test/arch/work/acd-guardrail-permission.test.mjs
- Suite: test/arch/work/acd-guidance-approval.test.mjs
- Suite: test/arch/work/acd-memory-vocabulary-one-home.test.mjs
- Suite: test/arch/work/acd-phase-door-not-a-driver.test.mjs
- Suite: test/bundle/adapters.test.mjs
- Suite: test/bundle/bundle-asset-manifest-complete.test.mjs
- Suite: test/bundle/continue-verify-autonomous-prose.test.mjs
- Suite: test/bundle/core-workspace.test.mjs
- Suite: test/bundle/guidance-rules.test.mjs
- Suite: test/bundle/yarn-installation.test.mjs
- Suite: test/command/application-assembly.test.mjs
- Suite: test/examples/continue-door-examples.test.mjs
- Suite: test/golden/assets-apply.test.mjs
- Suite: test/golden/assets-clean.test.mjs
- Suite: test/golden/assets-merge.test.mjs
- Suite: test/golden/work-init.test.mjs
- Suite: test/golden/work-update.test.mjs
- Suite: test/loop/autonomous-shell-out-prompt.test.mjs
- Suite: test/loop/drive-command-phase-drivers.test.mjs
- Suite: test/loop/plan/continue-is-build.test.mjs
- Suite: test/loop/plan/work-stop-resume.test.mjs
- Suite: test/mesh/assignment/mesh-assignment-directive.test.mjs
- Suite: test/mesh/session/mesh-session-spawn-handler.test.mjs
- Suite: test/mesh/worker/mesh-worker-driver-directive-command.test.mjs
- Suite: test/work/lifecycle/guidance-brief.test.mjs
- Suite: test/work/work-item-status-if-applicable.test.mjs
- Suite: test/work/work-item-status-lifecycle.test.mjs
- Suite: packages/core/test/adapter-warnings.suite.mjs
- Suite: packages/core/test/agent-model-solo-inert.suite.mjs
- Suite: packages/core/test/clean.suite.mjs
- Suite: packages/core/test/config-editor.suite.mjs
- Suite: packages/core/test/dsl-primitives.suite.mjs
- Suite: packages/core/test/graph-rendered-faces.suite.mjs
- Suite: packages/core/test/headroom-provision-platform.suite.mjs
- Suite: packages/core/test/headroom-toggle-cli.suite.mjs
- Suite: packages/core/test/hyperagent-runtime.suite.mjs
- Suite: packages/core/test/notion-doctor.suite.mjs
- Suite: packages/core/test/planning-init.suite.mjs
- Suite: packages/core/test/prompt-version.suite.mjs
- Suite: packages/core/test/tool-doctor-checks.suite.mjs
- Suite: packages/core/test/work-delegation.suite.mjs
- Suite: packages/core/test/work-init.suite.mjs
- Suite: packages/core/test/work-update.suite.mjs
- Suite: packages/specification-by-example/test/package-seams.suite.mjs
- Suite: packages/work-loop/test/runtime/asks.suite.mjs
- Suite: test/arch/store/acd-no-clobber-without-force.test.mjs
- Suite: test/arch/store/acd-unified-lock-sections.test.mjs
- Suite: test/arch/work/acd-accept-runs-the-plan-gate.test.mjs
- Suite: test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs
- Suite: test/arch/work/acd-in-review-runs-the-ratchet.test.mjs
- Suite: test/arch/work/acd-review-never-resumed.test.mjs
- Suite: test/audit/audit-command.test.mjs
- Suite: test/loop/loop-command-resume.test.mjs
- Suite: test/loop/plan/loop-runs-the-plan.test.mjs
- Suite: test/loop/review-stays-cold.test.mjs
- Suite: test/run/outcome-template-shared-home.test.mjs
- Suite: test/work/migrate-claude-command.test.mjs
- Suite: test/work/pairing-table.test.mjs
- Suite: test/work/verification-template.test.mjs
