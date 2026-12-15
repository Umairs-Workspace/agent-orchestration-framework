---
type: milestone
number: 236
slug: spec-delivery
title: "Projects can mix spec and acceptance-criteria delivery by milestone"
status: in-progress
owner: product-owner
created: 2026-12-14
updated: 2026-12-15
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/spec-delivery.md
depends: [229, 230]
---
# 236 · Projects can mix spec and acceptance-criteria delivery by milestone

## Objective

An operator can take a routine milestone from a short specification to a verified
outcome without writing stories or Gherkin. In the same project, they can require
scenario-level evidence for a more complex milestone. Both methods preserve the
reasoning behind autonomous decisions and the evidence supporting acceptance.

## Scope

- New projects start with `work.delivery: "spec"` in `.aof/aof.config.json`. Existing
  projects with no setting retain acceptance-criteria delivery. Accept `acd` as an
  alias for `acceptance-criteria`. Support a per-milestone `--delivery` override in
  Claude Code and Codex. Write the resolved method to SPEC frontmatter at creation.
  Preserve it through promotion, resume and changes to the project default. Legacy
  milestones without the field keep their existing behaviour.
- Run a spec milestone directly through build and verification. Show its method in
  the CLI and board. An empty acceptance-criteria milestone still needs refinement.
  Keep delivery independent of staffing and autonomy.
- Use four human-facing documents in spec delivery. SPEC holds scope, observable
  acceptance conditions and evidence-based sign-off. STATE holds the checkpoint and
  blockers. DECISIONS records material choices and assumptions as they arise, with
  evidence, reasoning and attribution. OUTCOME records delivered behaviour, surviving
  assumptions, gaps and optional lessons at acceptance. Preserve run and feedback
  records. Require no separate verification or retrospective document.
- Generate sign-off from current evidence for each expected result. Distinguish tests,
  agent observations and actual human approval. Reject missing, stale or failing
  evidence even on a direct move to `done`. Honour required reviews and project gates.
- Let an operator inspect autonomous decisions and unresolved assumptions during
  execution and at close. When confirmed security, regulatory or other requirements
  call for scenario-level evidence, escalate the same milestone to acceptance-criteria
  delivery. Preserve its reference, dependencies, edits, decisions and outstanding
  obligations. Reassess before resuming and prevent silent downgrades.
- Make spec OUTCOME lessons available to the learning harness through the existing
  lesson vocabulary, recall, recurrence and promotion paths. Preserve citations and
  avoid duplicate lessons on re-ingestion. Keep existing ACD retrospectives working.

**Demonstration.** In a new project, deliver a filtered CSV export from SPEC and
confirm that a missed sort order blocks sign-off. Correct it, inspect the recorded
decision and recall the lesson from a fresh session. Create another milestone with
`--delivery acd`. Show that a newly discovered mandatory requirement can also escalate
an in-progress spec milestone without losing its history. Compare operator effort,
sessions, runtime and missed defects for equivalent work on both methods.

**Outside scope.** Migrating accepted work, mixing delivery methods within one
milestone, replacing existing ACD contracts or implementing the separate guardrail
and evaluator milestones.

## Stories

- [x] `00_story_choose-delivery` — Pin the delivery method at creation on both runtimes.
- [x] `01_story_visible-assumptions` — Inspect the evidence behind autonomous choices and corrections.
- [x] `02_story_read-delivery` — See the method and current decisions in the CLI and board.
- [x] `03_story_run-and-escalate` — Run a spec milestone directly and escalate it without losing work.
- [x] `04_story_prove-acceptance` — Sign off each result against current evidence.
- [x] `05_story_recall-outcome-lessons` — Recover lessons once from the correct source.
- [x] `06_story_four-document-workflow` — Complete the same workflow in Claude Code and Codex and measure its cost.

## Testing

Regression: targeted
Rationale: Exercise both methods, all four controls, the new gate and affected readers on the final tree. Recheck the CLI budget, installed workflows, board and lesson publication after the interrupted run. The operator requested targeted sign-off on 15 December.

- Suite: test/run/regression-gate.test.mjs
- Suite: test/testing/test-run-record.test.mjs
- Suite: test/arch/grade/acd-gate-result-is-evidence.test.mjs
- Suite: test/arch/grade/acd-gate-door-lives-in-the-command-layer.test.mjs
- Suite: test/arch/testing/acd-test-record-one-writer.test.mjs
- Suite: test/arch/testing/acd-test-command-reports-not-decides.test.mjs
- Suite: test/arch/testing/acd-test-selection-reads-no-graph.test.mjs
- Suite: test/work/roundtrip-loop-proof.test.mjs
- Suite: test/arch/work/acd-spec-acceptance.test.mjs
- Suite: test/arch/work/acd-delivery-resolution.test.mjs
- Suite: test/arch/loop/acd-delivery-unit.test.mjs
- Suite: test/arch/memory/acd-lesson-source.test.mjs
- Suite: test/work/plan/accept-plan-gate.test.mjs
- Suite: test/work/plan/work-assess.test.mjs
- Suite: test/work/work-decisions.test.mjs
- Suite: test/work/work-init-config.test.mjs
- Suite: test/loop/plan/loop-runs-the-new-steps.test.mjs
- Suite: test/loop/plan/loop-runs-the-plan.test.mjs
- Suite: test/loop/plan/work-start.test.mjs
- Suite: test/loop/plan/work-stop-resume.test.mjs
- Suite: packages/work/test/memory-accounting.suite.mjs
- Suite: packages/work/test/memory-vocabulary.suite.mjs
- Suite: test/run/outcome-index-any-item.test.mjs
- Suite: test/surfaces/board-api.test.mjs
- Suite: test/arch/loop/acd-loop-state-rides-the-run-record.test.mjs
- Suite: test/arch/store/acd-cache-staleness-single-predicate.test.mjs
- Suite: test/arch/loop/acd-phase-loop-ids-one-home.test.mjs
- Suite: test/arch/work/acd-work-item-store-boundary.test.mjs
- Suite: test/arch/work/acd-work-root-one-enumerator.test.mjs
- Suite: test/arch/grade/acd-acceptance-horizon-single-predicate.test.mjs
- Suite: test/arch/diagrams/acd-diagram-layout-single-home.test.mjs
- Suite: test/arch/loop/acd-loop-record-never-gates.test.mjs
- Suite: packages/core/test/bundle-runtime-variants.suite.mjs
- Suite: packages/core/test/prompt-version.suite.mjs
- Suite: test/arch/command/acd-prompt-gate-ladder-parity.test.mjs
- Suite: test/golden/work-init.test.mjs
- Suite: test/golden/work-update.test.mjs
- Suite: test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs
- Suite: test/command/application-assembly.test.mjs
- Suite: test/arch/command/acd-cli-entry-executes.test.mjs

Stories inherit these checks. VERIFICATION.md records native tests, the board
walkthrough, CSV examples and stream checks. The earlier incomplete run remains
in REGRESSION.md. Unrelated desktop, daemon and provider suites are outside
this sign-off.

## Dependencies

- 229 provides assessment, execution plans and the start, stop and resume commands.
- 230 provides independent review of decisions and builds.

The [delivery proposal](../../planning/spec-delivery.md) contains the worked examples.
The [self-learning harness](../../planning/self-learning-harness.md) consumes the same
lesson records. Its later evaluation and guardrail work can proceed independently.
