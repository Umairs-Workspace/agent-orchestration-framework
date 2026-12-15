---
type: milestone
delivery: acceptance-criteria
number: 239
slug: efficient-regression
title: "Verify changes without repeating unnecessary tests"
status: in-progress
owner: product-owner
created: 2026-12-15
updated: 2026-12-15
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
retries and reporting together. Treat an overrun as a testing problem to
investigate. An incomplete inventory cannot pass.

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

## Stories

- [ ] `00_story_adopt-existing-test-maps` — Adopt the workflow without remapping tests.
- [ ] `01_story_explain-test-selection` — Explain the proposed checks during refinement.
- [ ] `02_story_evaluate-selection` — Catch missed regressions before trusting automatic selection.
- [ ] `03_story_check-focused-fixes` — Check a fix with the smallest reliable test run.
- [ ] `04_story_reuse-valid-evidence` — Run only the checks still needed for sign-off.
- [ ] `05_story_respect-gate-decisions` — Stop repeated requests for the same full run.
- [ ] `06_story_resume-interrupted-tests` — Recover verified progress after an interruption.
- [ ] `07_story_reduce-runner-overhead` — Reduce AOF test startup costs while preserving coverage.
- [ ] `08_story_measure-verification-time` — Make the 30-minute verification target measurable.

## Dependencies

Milestone 236 delivered both methods and the sign-off paths. The
[research and measurements](../../planning/research/RESEARCH-test-selection-and-regression.md)
predate the imported implementation. Use their incidents and comparisons as
test cases. The default recorded above supersedes the earlier rollout proposal.
