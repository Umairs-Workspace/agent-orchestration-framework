---
type: milestone
number: 227
slug: codex-prompt-v2
title: "Version 2 renders for Codex"
status: done
owner: product-owner
created: 2026-12-08
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/work-prompts-v2/README.md
depends: [225]
---
# 227 · Version 2 renders for Codex

## Objective

A Codex project at version 2 gets the native `continue`, `refine`, `verify` and `review`
workflows, the shared guides and the light and standard build helpers. A third helper, the judge,
requires a read-only grant enforced by Codex. On the researched release, interactive review lenses
run as labelled inline self-review. The loop runs its independent review in a fresh Codex session
using the version 2 assets. [Runtime findings](RESEARCH.md)

## Scope

In scope:

- **The lifecycle text.** Version 2 Codex text for the four lifecycle commands. Today it is one
  406 KB file, `packages/acd/assets/variants/codex/workflow.md`, split into named sections. The
  audit notes that it carries its own copies of the eight role sections and repeats one
  execution-contract paragraph 45 times. Version 1's Codex output does not change.
- **A judge Codex enforces.** First establish whether Codex enforces a read-only sandbox on a custom
  agent defined in `.codex/agents/*.toml`. The renderer treats `sandbox_mode` as a protected key it
  never writes (`packages/core/src/codex-settings.mjs`). Ship the judge only if Codex enforces the
  grant; otherwise record why not and decide where reviews run.
- **Helper models on Codex.** Claude aliases (`haiku`, `sonnet`) are not Codex model IDs. Tier models
  come from `work.agents.runtimes.codex.models`, and a Claude alias rendered into a Codex helper is
  reported. Also establish whether the app-server surface AOF drives exposes `model` on
  `spawn_agent` (the audit did not check).
- **The loop's review drive.** `packages/work-loop/src/commands/runtime-assets.mjs` refuses a Codex
  review phase unless `.codex/agents/aof-qa.toml` exists. At version 2 it requires the version 2
  review assets instead. Version 1 is unchanged.

Out of scope:

- Claude Code and OpenCode, which `prompt-v2-parity` covers.
- Removing the Codex role agents, which belongs to `prompt-v2-by-default`.

## Stories

- [x] [00 · The four Codex lifecycle skills run the version 2 workflow](stories/00_story_native-lifecycle-skills/STORY.md)
- [x] [01 · Codex build helpers honour native tier models](stories/01_story_native-helper-models/STORY.md)
- [x] [02 · The loop reviews a Codex build with the assets it installed](stories/02_story_review-drive-assets/STORY.md)

The operator selected the conditional judge outcome after checking the native grant. Interactive Codex reviews are labelled inline self-review. Independent loop reviews use a fresh Codex session. See [ADR-002](ARCHITECTURE.md#adr-002-keep-interactive-and-independent-reviews-distinguishable).

## Dependencies

- `prompt-v2-parity`: the guides, helpers, tier-aware observe and frozen-set coverage this builds on.

## Accept decision

Accepted on 2026-12-09 after all three stories passed, both live scenarios produced evidence, and the whole-tree gate recorded green on `bb3fabe7`. The live helper profile-selection limit is recorded with E6. [Verification](VERIFICATION.md) · [Regression gate](REGRESSION.md)
