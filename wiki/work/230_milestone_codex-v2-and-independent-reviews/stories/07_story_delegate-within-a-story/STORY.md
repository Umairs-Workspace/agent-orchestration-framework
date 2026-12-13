---
type: story
number: 07
slug: delegate-within-a-story
title: "An orchestrated build can delegate work within a single story"
parent: 230
status: in-progress
owner: product-owner
created: 2026-12-13
updated: 2026-12-13
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002, ADR-008]
depends: []
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-002-use-one-effective-codex-configuration, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-008-separate-story-dispatch-from-delegation-within-a-build, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, packages/contracts/src/agent-mode.mjs, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/guides/build.md, packages/core/src/work/bundle.mjs, packages/core/test/support/assets-services.mjs, test/support/cli-spawn.mjs, packages/core/test/index.mjs, test/work/story-context-contract.test.mjs, test/arch/bundle/acd-bundle-membership.test.mjs, test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs, test/arch/bundle/acd-bundle-manifest-hashes.test.mjs, scripts/generate-bundle-manifest.mjs, packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/v2/guides/build-milestone.md, packages/acd/assets/v2/references/workflow-contract-v2.md, packages/acd/assets/v2/commands/build.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/core/test/prompt-version.suite.mjs, wiki/planning/work-prompts-v2/prompt-version-2.md, .aof/aof.lock.json, .aof/guides/delegation.md, .aof/guides/build-milestone.md, .codex/aof/workflows/workflow-contract-v2.md, .agents/skills/aof-build/procedure.md, .claude/commands/aof/build.md, .opencode/commands/aof/build.md, .aof/aof.apply-journal.json]
files: [packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/v2/guides/build-milestone.md, packages/acd/assets/v2/references/workflow-contract-v2.md, packages/acd/assets/v2/commands/build.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/core/test/prompt-version.suite.mjs, wiki/planning/work-prompts-v2/prompt-version-2.md, packages/acd/assets/manifest.json, .aof/aof.lock.json, .aof/guides/delegation.md, .aof/guides/build-milestone.md, .codex/aof/workflows/workflow-contract-v2.md, .agents/skills/aof-build/procedure.md, .claude/commands/aof/build.md, .opencode/commands/aof/build.md, .aof/aof.apply-journal.json]
---
# 07 · An orchestrated build can delegate work within a single story

## User story

As an operator building a milestone with only one story ready,
I want the build session to delegate independent parts of that story to helpers when worthwhile,
so that I can shorten the build without starting a dependent story early.

## Tasks

- [ ] `tasks/00_keep-one-build-owner.feature` — Keep one owner across milestone, direct and loop builds.
- [ ] `tasks/01_choose-independent-work.feature` — Apply mode, capacity and independence checks inside the story.
- [ ] `tasks/02_verify-and-report.feature` — Verify returned work and distinguish helper activity from review.

## Notes

Stories 03–06 ran one at a time. The milestone guide ruled out helpers whenever the
wave contained one story, even when that story had work a helper could do independently.

- Keep the one ready story in the current checkout, with one build run and no worktree
  dispatch. Apply the same delegation criteria to direct, milestone and loop-driven builds.
  The loop retains control of which stories run and the existing concurrency bound applies.
- Consider a broad read-only search or tests written against a settled interface while
  the main session implements it in separate files. Keep small or tightly coupled work
  inline. Explain the choice and report only helpers that actually ran.
- Honour `--solo`, configured solo mode and the existing Codex fallback when named
  profiles are unavailable. Keep the shared guides and installed build instructions consistent.
- The main session integrates changes, verifies results and owns the records and gates.
  A helper's implementation work cannot count as independent review. Preserve Codex's
  labelled inline self-review and the separate fresh review session.
