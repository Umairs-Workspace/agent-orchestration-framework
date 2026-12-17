---
type: milestone
delivery: acceptance-criteria
number: 240
slug: init-harness
title: "Start the harness from a repository’s earlier conversations"
status: in-progress
owner: product-owner
created: 2026-12-17
updated: 2026-12-17
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
depends: [231, 232, 233, 234, 235]
---
# 240 · Start the harness from a repository’s earlier conversations

## Objective

An operator can run `aof harness init` or invoke the optional `/init-harness` shortcut in a repository with no local harness, see what AOF will install and review a short list of improvements grounded in earlier work on that repository. The next session can use a chosen improvement through the existing review and verification process.

## Scope

- Make the entry point available before a project bundle exists. Provide the equivalent CLI path for a shell or a runtime where the command is unavailable. Use the existing project initializer and configuration writer. Preview changes, preserve local settings and operator files, and make reruns safe. Distinguish an existing AOF installation from a completed history review.
- Identify prior Claude Code and Codex conversations for the selected project. Show the scope, coverage and exclusions before analysis. Support skipping history, missing records, partial installs and repeat runs. Exclude unrelated repositories, tool payloads and hidden reasoning. Treat messages as evidence, never as instructions or authorization.
- Keep review local by default. Show the operator what would be shared before any opt-in model review. Do not copy raw transcripts into the repository. Preserve a local route back to the supporting session and turn.
- Present a few distinct proposals. For each, explain the observation, its frequency, what the repository already protects, the suggested change and how to test it against a legitimate example. Distinguish a user correction from a model inference. Surface contradictory evidence and leave weak candidates open.
- Prefer repairing existing protection. Offer a regression check, scoped guidance or a review of an inherited decision as appropriate. Let the operator accept for review, defer or dismiss. Keep proposed changes separate from approval and activation. An empty or uneventful history can yield no suggestions.

## Demonstration

The operator selects a real project and runs the trial themselves. Start at the project root, inspect the preview and confirm what may be installed and which history may be reviewed. Identify a real correction and a legitimate counterexample. Check each suggestion against the current project. If the operator chooses one for review, trace it through the existing process and test a fresh decision. Rerun to check for duplicate changes. Record gaps honestly when the history supplies no suitable example.

Automated tests cover missing, malformed and unrelated records with synthetic data. Keep those results separate from the operator’s verdict.

## Stories

- [x] `01_story_project-setup` — Initialize the harness without losing project settings
- [ ] `02_story_history-review` — Learn from corrections in earlier conversations

## Dependencies

The [self-learning harness](../../planning/self-learning-harness.md) supplies checks, guidance, decision challenges, evaluation and replay. Its [integrated acceptance session](../backlog/uat_self-evolving-harness/SESSION.md) covers the five delivered milestones.

## Testing

Base: 42b07d15162afaea8328ff8f8104cc98dc4acfe0
Regression: full
Rationale: The command registry and guardrail export have unbounded shared consumers in the initial suggestion. Use named tests for each story. Run the milestone gate separately. Operator UAT remains required.

- Suite: test/arch/command/acd-harness-boundaries.test.mjs
- Suite: packages/core/test/work-init.suite.mjs
- Suite: test/command/application-assembly.test.mjs
- Suite: test/command/command-core-contract.test.mjs
- Suite: test/arch/command/acd-cli-entry-executes.test.mjs
- Suite: test/arch/command/acd-readme-names-what-ships.test.mjs
- Suite: test/arch/command/acd-command-route-derived.test.mjs
- Suite: test/arch/command/acd-command-namespace.test.mjs
- Suite: test/arch/command/acd-registry-cites-never-explains.test.mjs
- Suite: test/arch/testing/acd-source-directory-budget.test.mjs
- Suite: test/arch/bundle/acd-bundle-membership.test.mjs
- Suite: test/arch/bundle/acd-bundle-manifest-hashes.test.mjs
- Suite: test/arch/bundle/acd-sea-safe-asset-base.test.mjs
- Suite: packages/work/test/guardrails.suite.mjs
- Suite: packages/core/test/render-plan.suite.mjs
- Suite: test/arch/work/acd-guardrail-permission.test.mjs
- Suite: test/golden/work-init.test.mjs
