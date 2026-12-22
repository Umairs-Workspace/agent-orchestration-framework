---
type: story
number: 244
slug: every-plan-step-is-a-verb
title: "Every plan step is a verb an operator runs, and the loop runs the same verbs"
status: in-progress
owner: product-owner
created: 2026-12-22
updated: 2026-12-22
schema: 1
aofVersion: 0.1.0
reads: [packages/work/src/plan-gate.mjs, packages/contracts/src/work-plan.mjs, packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/commands/drive.mjs, packages/work/src/review-capture.mjs, packages/work/src/commands/resume.mjs, test/work/plan/accept-plan-gate.test.mjs, test/loop/plan/loop-runs-the-new-steps.test.mjs]
files: [packages/work/src/commands/plan-steps.mjs, packages/work/src/plan-gate.mjs, packages/contracts/src/work-plan.mjs, packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/commands/drive.mjs, packages/work/src/commands.mjs, packages/work/package.json, packages/core/src/application/bindings/commands/resume.mjs, packages/core/src/application/bindings/command-core.mjs, packages/acd/assets/commands/verify.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/manifest.json, docs/acd.md, test/work/plan/accept-plan-gate.test.mjs, test/loop/plan/loop-runs-the-new-steps.test.mjs, test/loop/review-stays-cold.test.mjs, test/command/command-core-contract.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs]
---
# 244 · Every plan step is a verb an operator runs, and the loop runs the same verbs

## User story

As **an operator who builds a milestone story by story, outside the loop**,
I want **to record each step its plan requires (an approval, a benchmark, a security review) with a
verb I run myself, and the loop to run those same verbs**,
so that **accepting work never requires starting a loop or waiving a step, and a milestone's
required security review is enforced on its stories however they were built.**

## Tasks

- [x] `tasks/00_approve-and-benchmark-are-verbs.feature` — `aof work approve` and `aof work benchmark` record what the accept gate reads, and the loop runs and honours the same verbs
- [x] `tasks/01_a-security-review-runs-by-hand.feature` — `aof work drive review <story> --lens security [--since <commit>]` records the security review the gate reads
- [x] `tasks/02_a-story-inherits-its-milestones-story-steps.feature` — A story with no plan owes the story steps its milestone's plan requires, in the loop and at acceptance, and every refusal names a verb

## Notes

Assimilated (`aof:assimilate-code`, 2026-12-22) from commit 430d3ff3 on `feature/step-verbs`. Raised by
software-factory milestone 02 (finding F-3): its plan required `security-review` and `approve`, and the
only way to record either was a loop run. Investigation found a second gap: `security-review` is a
story step, an acceptance-criteria milestone checks only its item steps, and 02's stories had no plan
of their own, so the required review was enforced on nothing, in the loop as well as at acceptance.

The operator's rule (2026-12-21): the loop runs, in sequence, verbs an operator can run outside it. No
step's work or evidence may be loop-only.

## Findings

- **F-01 (important, not blocking) — the spec milestone's approval path is untested.** For a spec
  milestone, `aof work approve` records the `work:status --evidence` approval on the run so the loop
  matches it; no test drives a spec milestone through the verb.
- **F-02 (important, not blocking) — `--since` is untested on the Codex review path.** The new flags
  are tested on the Claude review session only; `driveNative` receives the same review source.
- **F-03 (minor) — inheritance widens what a planless story owes.** A planless story under a
  milestone whose plan requires `code-review` or `security-review` now owes it. In this repository
  239/03 and 239/04 were in progress without plans when this landed, under a milestone that requires
  `security-review`.
- **F-04 (QA gap) — no test asserts that a benchmark refusal names `aof work benchmark`.** The
  security-review and approval refusals are asserted; the benchmark's verb was checked by hand only
  (task 02, the `@manual` scenario).
