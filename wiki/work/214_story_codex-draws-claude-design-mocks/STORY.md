---
type: story
number: 214
slug: codex-draws-claude-design-mocks
title: "A Codex operator can draw and approve Claude Design mocks"
status: done
owner: product-owner
created: 2026-11-30
updated: 2026-11-30
schema: 1
aofVersion: 0.1.0
tags: [codex, design-system, mocks]
reads:
  - wiki/work/198_milestone_design-system/VERIFICATION.md
  - wiki/work/212_story_design-system-mocks-draws-an-unrefined-milestone/STORY.md
  - packages/design-system/assets/bundle.json
  - packages/design-system/assets/commands/design-system.md
  - packages/design-system/assets/fragments/design-system/refine.md
  - packages/design-system/src/mocks.mjs
  - packages/design-system/src/commands.mjs
  - packages/core/src/work/bundle-runtime.mjs
  - packages/acd/assets/variants/codex/workflow.md
  - packages/execution/src/session-driver.mjs
  - test/arch/practices/acd-design-system-verbs-offline.test.mjs
  - test/arch/ui/acd-imported-mock-self-contained.test.mjs
  - test/arch/assignment/acd-worker-driver-no-headless-print.test.mjs
files:
  - packages/acd/assets/manifest.json
  - .claude/commands/aof/design-system.md
  - .claude/commands/aof/refine.md
  - .claude/commands/aof/verify.md
  - .agents/skills/aof-refine/procedure.md
  - .agents/skills/aof-design-system/SKILL.md
  - .codex/aof/workflows/workflow-contract.md
  - test/arch/command/acd-bundle-runtime-variants.test.mjs
  - packages/design-system/assets/fragments/design-system/refine.md
  - packages/design-system/assets/fragments/design-system/verify.md
  - packages/design-system/assets/commands/design-system.md
  - packages/design-system/src/commands.mjs
  - packages/design-system/src/mocks.mjs
  - packages/design-system/test/mocks.suite.mjs
  - test/fixtures/application/command-inventory.json
  - packages/design-system/assets/bundle.json
  - packages/design-system/assets/commands/design-system.codex.md
  - packages/design-system/assets/fragments/design-system/refine.codex.md
  - packages/design-system/README.md
  - packages/design-system/test/practice.suite.mjs
  - packages/design-system/test/index.mjs
  - packages/design-system/test/codex-mocks.suite.mjs
  - test/arch/practices/acd-design-system-practice.test.mjs
  - test/arch/practices/acd-runtime-scoped-prose.test.mjs
  - wiki/work/214_story_codex-draws-claude-design-mocks/VERIFICATION.md
---
# 214 · A Codex operator can draw and approve Claude Design mocks

## User story

As an operator refining a UI milestone in local Codex, I want to ask for mocks on my project's Claude Design canvas and review them from the same Codex conversation, so that I can settle the screens before implementation and give verification an approved visual baseline.

## Tasks

- [x] [00 · Prove an authenticated canvas round trip](tasks/00_prove-the-canvas-round-trip.feature) — direct approval verified on Sijil. The operator waived live revision scenario E1 at acceptance.
- [x] [01 · Reach the same milestone page from Codex](tasks/01_resolve-the-milestone-page.feature)
- [x] [02 · Review and recover the hosted draft](tasks/02_review-the-hosted-draft.feature)
- [x] [03 · Import the approved revision and reuse it in refine](tasks/03_reuse-the-approved-baseline.feature)
- [x] [04 · Codex runs the matching design-system command in interactive Claude Code](tasks/04_codex-runs-design-system-commands-in-interactive-claude.feature)
- [x] [05 · Codex refine selects the enabled canvas workflow](tasks/05_codex-refine-selects-the-canvas-workflow.feature)
- [x] [06 · Compare the approved revision with the pull before import](tasks/06_compare-review-and-pull-before-import.feature)

## Notes

Calling `$aof-design-system mocks <milestone>` or `$aof-design-system extract [<exported-mocks-dir>…]` in Codex must start the corresponding `/aof:design-system` command in interactive Claude Code. Codex relays the conversation and returns the result. Interactive `$aof-refine <milestone>` reaches the same drawing steps. A configured system may be an artifact link or an exact title. The first successful request records the project canvas if one is missing. Subsequent requests use its stored link and the page ID returned by `canvas pages`.

### Research · 2026-11-30

The [live probe log](RESEARCH.md) records what the installed CLI actually exposed from Codex.

Milestone 198 demonstrated drawing, approval and import in an interactive Claude session. Story 212 added drawing before refinement. Both entry points use the same drawing instructions. At the time of the initial probe, the bundle gave those instructions and the design-system command to Claude alone. The missing capability in Codex is access to the hosted canvas. AOF can already resolve milestone pages, import a pulled canvas and capture its frames locally. [198 verification](../198_milestone_design-system/VERIFICATION.md) · [212 story](../212_story_design-system-mocks-draws-an-unrefined-milestone/STORY.md) · [Bundle](../../../packages/design-system/assets/bundle.json)

This Codex session successfully ran `claude --version` (2.1.332) and `claude --help`. Print mode accepts a prompt and can return JSON. Anthropic documents Artifacts as **off by default** for `claude -p`. The documented `enableArtifact: true` follows normal availability, and `--allowedTools` grants permission to use a tool that is already available. Neither establishes that a print invocation can publish a Design canvas. Publishing requires an eligible claude.ai sign-in and organization policy, and the Design template must be available to the account. Codex's command sandbox and network approvals also apply to the child. This research used local CLI help and vendor documentation. The subsequent Project Sijil run exercised publish, approval, pull and capture. The two-version live revision check remains open. [Artifact availability and Design templates](https://code.claude.com/docs/en/artifacts) · [Claude settings](https://code.claude.com/docs/en/settings-reference#enableartifact) · [Codex command permissions](https://developers.openai.com/codex/agent-approvals-security)

**Interactive handoff.** Codex opens Claude Code in a pseudo-terminal in the project directory and passes the matching slash command with the operator’s arguments. Anthropic supports an initial prompt (`claude "<brief>"`) and resumption by session ID. AOF already launches interactive Claude sessions through a terminal provider. Reuse that facility where it fits. Claude handles hosted Artifact operations. Codex owns the milestone, the operator conversation and the offline AOF verbs. Task 04 also exposes Claude’s existing extraction workflow from Codex, including the first-time setup case. System re-sync and unattended loop execution are separate work. [Claude CLI reference](https://code.claude.com/docs/en/cli-reference) · [AOF session driver](../../../packages/execution/src/session-driver.mjs)

### Acceptance

1. **Verify the interactive transport in the live project.** The operator runs the [live-project check](VERIFICATION.md#live-project-check) from local Codex using their chosen project's existing Design System, canvas and draft page. Draw one new board, return its page link and version, revise the same board, then read back the revised version and inspect its files. Record the CLI version, invocation and observed results. Record the first failed operation if the live run cannot finish. The operator invokes the installed Codex skill to perform this check.
2. **Reach it from both mock workflows.** With the practice enabled, the operator can start in Codex refine or request mocks before refine for an eligible numbered milestone. The latter uses `aof design-system mocks target --item <milestone> --json`. Use the configured system and project canvas, resolve the milestone page through `canvas pages`, and start from boards already there. Both entry points use one drawing procedure. The designer can supply the brief with its existing tool grants.
3. **Review a specific draft.** Codex presents the real page link, the version and any design-system gaps. Revise updates the same page and returns it for review. Later leaves the page available and the local baseline intact. On Approve, pull the reviewed version into scratch space. If it changed and the approved version cannot be retrieved, present the new version for review.
4. **Use the existing baseline.** Pass the pulled canvas, boards and dependencies through `mocks import` and `mocks capture`. The resulting frames render offline, and the import records the page, canvas and system versions, gaps and approval reference. A later refine reuses a current approved import and names its frames in `DESIGN.md`. The pre-refine command leaves that document to refine.
5. **Make failure recoverable.** With the practice off, Codex follows its existing workflow. With Claude missing, sign-in or Artifact access unavailable, network permission denied, or a child interrupted, Codex reports the failed step and how to resume. Preserve the last approved baseline and reconnect to an existing draft on retry. A local HTML response or a claimed link without a readable Design version cannot pass the transport test.

Cover the decision paths with a stubbed Claude session and fixture files. Keep the authenticated draw–revise–read-back as operator evidence. The existing Claude workflow, offline design-system verbs and interactive worker-driver contract provide the regression checks. [Drawing and import procedure](../../../packages/design-system/assets/fragments/design-system/refine.md) · [Worker-driver contract](../../../test/arch/assignment/acd-worker-driver-no-headless-print.test.mjs)
