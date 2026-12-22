---
type: milestone
number: 231
slug: lessons-become-checks
title: "An operator correction becomes a regression check"
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-21
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
depends: []
---
# 231 · An operator correction becomes a regression check

## Objective

An operator can raise a concern during a retrospective, inspect a proposed lint rule, static
analysis check or test, and approve it. A fresh session that repeats the mistake then fails
the normal project checks, even with memory disabled.

## Scope

- Start with one project and the tools it already runs. Link each concern to its original
  feedback, finding or lesson. Preserve the operator's wording separately from the inferred
  cause. A first incident is enough.
- Look for an existing check first. If one missed the incident, explain why and propose
  repairing it. Otherwise choose the smallest reliable check for the behaviour. Explain
  when the problem needs judgement and leave that concern open for guidance.
- Produce a reviewable change including the check, its registration and examples. Keep new
  executable code subject to the project's review and execution permissions. Feedback alone
  grants no authority to run scripts, install tools or change permissions.
- Record approved guardrails in project-owned `.aof/` state. Track identity, scope, source,
  revision and the existing check that enforces each. Reuse the fitness register and
  retrospective promotion references. Mark a lesson promoted only once the approved check
  runs through the normal runner. Repeating the retrospective must not duplicate it.
- Allow the operator to decline, defer or revert a proposal with a reason. Preserve the
  lesson and history. A disabled or missing check cannot count as protection.

**Demonstration.** Use a fictional printing service. Embedding a library logo in the
shared engine fails. Supplying artwork in a client-owned print job passes. Rename the
client and repeat. Show the failure in a fresh checkout and
show that declining the proposal leaves the project unchanged.

**Outside this milestone.** Agent guidance, independent model evaluation, automatic adoption
and distribution to other repositories.

## Project trial for milestone 22 · 21 December 2026

Check that the current product still matches the full gate before accepting an opted-in milestone.

## Project trial for milestone 21 · 20 December 2026

Catch a mislabelled fitness register while the milestone is being refined.

## Project trial for milestone 20 · 19 December 2026

Require passing test evidence before spending a launch when the project enables regression preflight.

## Stories

- [ ] `00_story_review-a-check` — Review, verify and withdraw a project check from a retrospective.

## Dependencies

Uses the existing retrospective, fitness checks and lesson promotion records. Can start independently.

## Testing

Regression: targeted
Rationale: The new command composes existing test and lesson readers. Cover its state, runner boundary, registry, package imports, runtime prompts and generated assets. The importer scan reaches the application assembly broadly. No shared execution, UI or memory retrieval behaviour changes. Check the native application catalog separately.
- Suite: packages/work/test/guardrails.suite.mjs
- Suite: test/arch/work/acd-guardrail-permission.test.mjs
- Suite: packages/work/test/memory-vocabulary.suite.mjs
- Suite: packages/work/test/memory-accounting.suite.mjs
- Suite: test/testing/test-command-contract.test.mjs
- Suite: test/command/application-assembly.test.mjs
- Suite: test/bundle/core-workspace.test.mjs
- Suite: test/bundle/yarn-installation.test.mjs
- Suite: test/arch/command/acd-command-route-derived.test.mjs
- Suite: test/arch/command/acd-command-layer-imports-downward.test.mjs
- Suite: test/arch/command/acd-registry-cites-never-explains.test.mjs
- Suite: test/arch/testing/acd-test-command-reports-not-decides.test.mjs
- Suite: test/arch/bundle/acd-bundle-manifest-hashes.test.mjs
- Suite: test/arch/bundle/acd-bundle-membership.test.mjs
- Suite: packages/core/test/bundle-runtime-variants.suite.mjs
- Suite: test/loop/autonomous-shell-out-prompt.test.mjs
- Suite: test/golden/work-init.test.mjs
- Suite: test/golden/work-update.test.mjs
- Suite: test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs
- Suite: test/arch/testing/acd-test-suite-registration.test.mjs
- Suite: test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs
- Suite: test/arch/command/acd-declared-id-single-home.test.mjs
- Suite: test/arch/work/acd-memory-vocabulary-one-home.test.mjs
