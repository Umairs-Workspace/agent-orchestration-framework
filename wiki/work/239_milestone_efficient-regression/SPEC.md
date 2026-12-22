---
type: milestone
delivery: acceptance-criteria
number: 239
slug: efficient-regression
title: "Verify changes without repeating unnecessary tests"
status: in-progress
owner: product-owner
created: 2026-12-15
updated: 2026-12-21
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/research/RESEARCH-test-selection-and-regression.md
depends: [236]
---
# 239 · Verify changes without repeating unnecessary tests

## Objective

After a focused fix, an operator can see which checks matter, why they matter,
which results still count and what remains before sign-off. AOF runs the missing
checks, broadens coverage when the impact is uncertain and remembers the
operator’s answer across sessions. The same rules apply to spec and
acceptance-criteria delivery in Claude Code and Codex.

For AOF itself, aim for a trustworthy decision within **30 minutes end to end**
on a declared reference environment. Count preparation, queues, failed attempts,
retries and reporting together. The operator approved a two-minute tolerance
for this milestone (D5). Investigate any duration over 32 minutes.
An incomplete inventory cannot pass.

## Scope

### Imported implementation

The following work is already on the branch. Keep these behaviours covered
during refinement. The implementation and its original sign-off stay in history.

| Revision | What is already available |
| --- | --- |
| `f03ba35e` | A milestone can list a rationale and required suites under `## Testing` in SPEC. Named `aof test` runs can carry the item ref and reason. The targeted gate checks existing results and acceptance rechecks them. Build and verify instructions cover both methods. The CLI recognises a recorded decline for a repeat launch. |
| `fad967c3` | [236’s acceptance record](../236_milestone_spec-delivery/VERIFICATION.md#acceptance-record) shows how the selected 40 suites supplied 768 passes. After a missing UI build only the two suites sharing the failed record were repeated. The [interrupted full run](../236_milestone_spec-delivery/REGRESSION.md) remains visible. |
| `6fa70c37` | Targeted plans are allowed by default. `work.test.gate.allowTargeted: false` opts out, including for projects without a custom runner. Omission of a targeted plan still selects full regression. Existing test maps work unchanged. |

Today a reviewer chooses the list. Evidence matches a snapshot of the tested
content. A tracked fix can invalidate unrelated passes. The 236 example reused
results after building an ignored prerequisite on unchanged source. It does
not demonstrate safe reuse across code changes.

### Further work

- Carry project policies and runner capabilities through installation and updates.
  Keep the testing guide project-owned. Plan in SPEC, let stories inherit it and
  keep evidence in the existing sign-off records and machine-readable runs.
- Explain the scope from the whole item change, including downstream consumers,
  mandatory checks and previous failures. Compare proposed selections with known
  failures before allowing automated narrowing.
- During build, diagnose cheaply and test the fix. At verification, account for
  every required result, preserve safe progress and explain any broader launch.
- Address the cost of AOF’s own runner and measure whether the changes work
  under realistic conditions. Preserve coverage and independent broader checks.

**Boundaries.** Keep project opt-outs, approvals, live observations, security
and regulatory checks binding. No per-item TESTING.md, mandatory remapping,
blanket timeout cut, or automatic waiver. Keep full checks for unknown impact
and required integration or release coverage. Do not change downstream
repositories as part of capturing this work.

## Project trial for milestone 22 · 21 December 2026

Preserve unfinished work when a runner declines to start, show every failing suite and recheck the tested content before acceptance.

## Project trial for milestone 21 · 20 December 2026

Cover changes committed with the SPEC and stop a stale batch before another launch.

## Project trial for milestone 20 · 19 December 2026

Reconcile selected suites before an opted-in full gate, including inventories larger than the usual 200 records.

## Stories

- [x] `00_story_adopt-existing-test-maps` — Adopt the workflow without remapping tests.
- [x] `01_story_explain-test-selection` — Explain the proposed checks during refinement.
- [x] `02_story_evaluate-selection` — Catch missed regressions before trusting automatic selection.
- [ ] `03_story_check-focused-fixes` — Check a fix with the smallest reliable test run.
- [ ] `04_story_reuse-valid-evidence` — Run only the checks still needed for sign-off.
- [x] `05_story_respect-gate-decisions` — Stop repeated requests for the same full run.
- [x] `06_story_resume-interrupted-tests` — Recover verified progress after an interruption.
- [x] `07_story_reduce-runner-overhead` — Reduce AOF test startup costs while preserving coverage.
- [x] `08_story_measure-verification-time` — Make the 30-minute verification target measurable.

## Follow-up after acceptance · 18 December 2026

The CRM trial exposed a gap between test planning and harness work. Apply these
rules to `/aof:build-harness` and its Codex equivalent.

- A permitted guardrail verification selects the one approved suite. Refuse
  missing selection support or inconclusive proof without launching a larger run.
- During impact assessment, report recognized AOF history separately when
  there is no known test consumer. Keep actual consumers, declared checks,
  previous failures, opt-outs and unknown application changes binding.
- Assess application changes against the complete diff. Explain any expansion,
  including all feature tests, and wait for separate explicit approval.
- Replay CRM commit `42acb5b` with and without its proposal record. The record
  must leave the affected suite set unchanged.

The original acceptance and testing plan below remain the historical baseline.
See [D6](DECISIONS.md#d6--test-scope-during-harness-work) for this correction.

## Dependencies

Milestone 236 delivered both methods and the sign-off paths. The
[research and measurements](../../planning/research/RESEARCH-test-selection-and-regression.md)
predate the imported implementation. Use their incidents and comparisons as
test cases. The default recorded above supersedes the earlier rollout proposal.

## Testing

Regression: targeted
Rationale: Check the changed CLI, both delivery methods, installer output, runner isolation, native inventory, recovery, CI comparison, operator decisions, timing and every declared control on the integrated tree. See D4 for the independent coverage retained outside this plan.

- Suite: test/testing/test-run-record.test.mjs
- Suite: test/run/regression-gate.test.mjs
- Suite: test/arch/testing/acd-test-record-one-writer.test.mjs
- Suite: test/arch/grade/acd-gate-door-lives-in-the-command-layer.test.mjs
- Suite: test/arch/grade/acd-gate-result-is-evidence.test.mjs
- Suite: test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs
- Suite: test/arch/work/acd-spec-acceptance.test.mjs
- Suite: test/work/roundtrip-loop-proof.test.mjs
- Suite: test/testing/test-command-contract.test.mjs
- Suite: test/testing/test-fix-rounds.test.mjs
- Suite: test/testing/test-importer-scan.test.mjs
- Suite: test/testing/test-selection-replay.test.mjs
- Suite: test/arch/testing/acd-one-selector-one-changed-set.test.mjs
- Suite: test/arch/testing/acd-test-command-reports-not-decides.test.mjs
- Suite: test/arch/testing/acd-test-selection-reads-no-graph.test.mjs
- Suite: test/arch/command/acd-declared-program-single-speller.test.mjs
- Suite: test/testing/test-sharded-report.test.mjs
- Suite: test/command/command-core-contract.test.mjs
- Suite: test/command/application-assembly.test.mjs
- Suite: test/arch/testing/acd-test-suite-registration.test.mjs
- Suite: test/arch/testing/acd-suite-registration-single-decider.test.mjs
- Suite: test/arch/testing/acd-source-directory-budget.test.mjs
- Suite: test/bundle/yarn-installation.test.mjs
- Suite: test/bundle/core-workspace.test.mjs
- Suite: test/golden/golden-harness.test.mjs
- Suite: test/golden/work-stream-execution.test.mjs
- Suite: test/arch/testing/acd-golden-baselines-written-by-the-script.test.mjs
- Suite: test/arch/testing/acd-golden-baselines-eol-pinned.test.mjs
- Suite: test/arch/testing/acd-golden-normaliser-closed.test.mjs
- Suite: test/arch/work/acd-work-stream-golden-boundary.test.mjs
- Suite: test/testing/test-layout-check.test.mjs
- Suite: test/work/lifecycle/work-update-test-layout.test.mjs
- Suite: test/work/lifecycle/map-tests-command.test.mjs
- Suite: test/arch/command/acd-prompt-gate-ladder-parity.test.mjs
- Suite: test/arch/bundle/acd-bundle-manifest-hashes.test.mjs
- Suite: test/golden/work-init.test.mjs
- Suite: test/golden/work-update.test.mjs
- Suite: packages/core/test/bundle-runtime-variants.suite.mjs
- Suite: packages/core/test/prompt-version.suite.mjs
- Suite: test/work/lifecycle/work-test-declared.test.mjs
- Suite: test/loop/autonomous-shell-out-prompt.test.mjs
- Suite: packages/core/test/render-plan.suite.mjs
- Suite: test/arch/command/acd-bundle-runtime-variants.test.mjs
- Suite: test/command/native-units.test.mjs
