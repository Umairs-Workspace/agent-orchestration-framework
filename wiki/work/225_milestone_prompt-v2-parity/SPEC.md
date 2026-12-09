---
type: milestone
number: 225
slug: prompt-v2-parity
title: "A version 2 project loses nothing a version 1 project has"
status: done
owner: product-owner
created: 2026-12-08
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/work-prompts-v2/README.md
---
# 225 · A version 2 project loses nothing a version 1 project has

## Objective

A project that sets `"version": "2"` on Claude Code or OpenCode gets everything a version 1 project
gets: the prose its practices add, a cost report that means something, the tool boundaries the frozen
set protects, and a doctor that says when a key has stopped doing anything. An operator can opt a
project into version 2 without having to check what silently stopped working.

The first slice, PR #31 (`d9e44161`, the version key, the overlay, the four version 2 lifecycle
commands, 14 guides and three tier helpers), is on record as governed work, not just a commit.
`wiki/planning/work-prompts-v2/prompt-version-2.md` describes what it renders. The audit beside it
(`README.md`) is the inventory of what the role agents provide and where each piece goes.

## Scope

In scope:

- **PR #31 on record.** Assimilate the shipped slice as this milestone's first story
  (`aof:assimilate-code`), with its review, so later stories build on an accepted base.
- **Practice prose reaches a version 2 session.** Fragments that target a role brief reach only a
  spawned role, and a version 2 session reads no brief: specification-by-example's five
  `ownership.examples` fragments, design-system's `ownership.design-system` and the
  `ownership.research` fragment. Each gets a version 2 target, a guide or command slot. A practice
  whose prose would still land only in a brief at version 2 is reported, as `practice-no-effect`
  already does for runtimes (`packages/core/src/work/bundle-compose.mjs`).
- **Cost attribution by tier.** `aof work observe` counts only `aof-developer` as build
  (`BUILD_ROLES`, `packages/work/src/observe.mjs`), so code written by `aof-helper-standard` is
  reported as governance. Version 2 runs are split by tier (the two build helpers build, the judge
  governs), and work done inline is reported as unsplit, not as governance. The spike that follows
  depends on these numbers.
- **Tool boundaries.** The frozen set's three "agent tool scope" protections (`locked-contract`,
  `litmus`, `tag-vocabulary`, `packages/acd/assets/frozen-set.jsonc`) cover the version 2 helpers.
  The judge's read-only grant becomes a protection, not only a test. The prompt audit's role-tool
  rule (`packages/work/src/audit/prompt-layer.mjs`) checks the helpers' grants at version 2.
- **Inert keys are reported.** At version 2, any key that only steers a role agent
  (`work.agents.productOwner`, role-keyed `work.agents.models` entries) is reported by validate or
  doctor, not silently ignored.

Out of scope:

- Codex: the lifecycle commands' Codex text, a Codex judge and the loop's Codex review drive belong
  to `codex-prompt-v2`.
- Version 2 text for the other commands, removing the role agents, and making version 2 the default
  belong to `prompt-v2-by-default` (backlog), which the spike `prompt-v2-earns-the-default` decides.
- Any change to version 1 output. The existing golden baselines stay byte-identical.

## Stories

- [x] [00 · A project can opt into the version 2 prompts, and version 1 renders unchanged](stories/00_story_prompt-v2-first-slice/STORY.md):
  PR #31, assimilated. Accepted 2026-12-08.
- [x] [01 · A practice's role prose reaches a version 2 session](stories/01_story_practice-prose-reaches-v2/STORY.md)
- [x] [02 · The cost report counts a build helper's code as build](stories/02_story_observe-splits-by-tier/STORY.md)
- [x] [03 · The frozen set protects the version 2 helpers' tool grants](stories/03_story_helpers-under-the-frozen-set/STORY.md)
- [x] [04 · The prompt audit catches a helper told to run what it cannot](stories/04_story_prompt-audit-reads-helper-grants/STORY.md)
- [x] [05 · Validate says which commands a role key still reaches at version 2](stories/05_story_narrowed-agent-keys-reported/STORY.md)
- [x] [06 · A run's recorded spend counts each message once](stories/06_story_run-spend-counts-each-message-once/STORY.md):
  added 2026-12-08 at 225/02's Contract (`225/02 Q1`).

00 comes first. 01 and 03 both write `packages/core/src/work/bundle.mjs`, so they are built one after
the other. 02, 04, 05 and 06 share no written file with any other story. The "inert keys" scope bullet
is delivered as ADR-005 corrects it: at version 2 those keys are narrowed, not inert.

## Dependencies

- PR #31 on `feature/prompt-version-2`. This milestone is built on that branch.

## Accept decision

**Accepted 2026-12-09 by `aof:verify 225`.** All seven stories are accepted (00 on 2026-12-08 by
`aof:verify 225/00`, 01–06 by this run). The regression gate ran once, on a clean tree at `6e91e309`,
and is green (`REGRESSION.md`). Both fitness functions are green and were probed red. The three
`@manual` scenarios were run on this MacBook. No `@uat` scenario and no UI surface. Findings F-01 to
F-04 are fixed, and none is open. `aof:validate 225` PASS; `aof work doctor 225` reports no
`control-unresolved`. Evidence in `VERIFICATION.md`, outcome in `OUTCOME.md`, lessons in
`RETROSPECTIVE.md`.
