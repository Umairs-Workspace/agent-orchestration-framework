---
type: story
number: 215
slug: auto-approve-workspace
title: "A workspace can opt in to auto-approving claude's repository prompts, so a loop's lanes never sit on a dialog nobody can answer"
status: done
owner: product-owner
created: 2026-11-10
updated: 2026-11-30
schema: 1
aofVersion: 0.1.0
tags: [loop, claude, trust, mcp, config]
reads:
  - wiki/work/215_story_auto-approve-workspace/EXAMPLES.md
  - wiki/work/TESTING.md
  - packages/execution/src/session-driver.mjs
  - packages/execution/src/terminal/session-screen.mjs
  - packages/core/src/workspace.mjs
  - packages/core/src/application/bindings/work.mjs
  - packages/core/src/application/bindings/agent-session-driver.mjs
  - packages/core/src/application/bindings/command-core.mjs
  - packages/work/src/commands/doctor.mjs
  - packages/work-loop/src/engine.mjs
  - packages/work-loop/src/wave.mjs
  - packages/mesh/src/worker-execution.mjs
  - test/arch/terminal/acd-screen-registry-is-recorded.test.mjs
  - test/arch/loop/acd-loop-concurrency-single-home.test.mjs
  - test/terminal/session-screen-verdicts.test.mjs
  - test/fixtures/claude-screens/trust.json
  - test/fixtures/claude-screens/mcp-approval.multi.json
files:
  - packages/contracts/src/loop-bounds.mjs
  - packages/contracts/src/local-config.mjs
  - packages/execution/src/claude-trust.mjs
  - packages/execution/src/terminal/claude-screens.mjs
  - packages/core/src/application/bindings/claude-trust.mjs
  - packages/core/src/application/bindings/commands/drive.mjs
  - packages/core/src/application/bindings/config-inspect.mjs
  - packages/core/src/application/bindings/work/doctor.mjs
  - packages/core/src/application/bindings/commands/auto-approve.mjs
  - packages/work/src/commands.mjs
  - packages/work/src/commands/auto-approve.mjs
  - packages/work-loop/src/commands/drive.mjs
  - packages/work-loop/src/commands/loop.mjs
  - packages/work-loop/src/commands/runtime-invocation.mjs
  - test/fixtures/claude-screens/trust.permissions.json
  - test/fixtures/application/command-inventory.json
  - test/terminal/claude-screens-registry.test.mjs
  - packages/execution/test/screen.test.mjs
  - test/loop/loop-bounds.test.mjs
  - test/loop/loop-auto-approve-halt.test.mjs
  - test/command/config-inspect.test.mjs
  - test/work/auto-approve-command.test.mjs
  - test/work/doctor-auto-approve-lane.test.mjs
  - wiki/work/215_story_auto-approve-workspace/VERIFICATION.md
---
# 215 · A workspace can opt in to auto-approving claude's repository prompts

## User story

As **the operator who starts `aof work loop` in a repository and walks away**,
I want **to declare once, in that workspace's config, that loop lanes may approve claude's
repository prompts (folder trust, and the project's MCP servers I name) on my behalf — and, when I
have not declared it, for a lane that meets such a prompt to stop at once and tell me what to run**,
so that **a loop never burns its whole retry cap on 60-second timeouts behind a dialog no one can
see, and a repository I have never opened in `claude` myself can still be looped unattended.**

## Tasks

<!-- Authored by aof:refine. -->

- [x] [00 · The opt-in is a per-person key](tasks/00_the-opt-in-is-a-per-person-key.feature)
- [x] [01 · A prompt no one can answer stops the lane by name](tasks/01_a-prompt-no-one-can-answer-stops-the-lane-by-name.feature)
- [x] [02 · The opt-in answers for the main checkout before a lane spawns](tasks/02_the-opt-in-answers-for-the-main-checkout-before-a-lane-spawns.feature)
- [x] [03 · An operator finds and adopts the opt-in](tasks/03_an-operator-finds-and-adopts-the-opt-in.feature)
- [x] [04 · A real loop on a never-opened repository](tasks/04_a-real-loop-on-a-never-opened-repository.feature)

## Notes

**Evidence (2026-11-10, <downstream-project>, loop 14).** With the pty spawn fixed (node-pty's
`spawn-helper` restored to executable), every lane's `claude` started and then sat on a prompt until
the 60 s readiness timeout, three attempts per lane, halting `cap-exhausted` with only
`failureReason=timeout`. The screens are in `~/.aof/mesh/logs/degrade.log` (`screen-not-ready`):

1. **"Quick safety check"** — the folder-trust prompt, in its newer form that also lists the
   permission rules the project's `.claude/settings.json` pre-approves.
2. **The MCP enable prompt** for the project's `.mcp.json` servers (`<project-server>`, `aspire`).

**Why aof's pre-trust stopped working.** `ensureWorktreeTrusted` (`packages/execution/src/claude-trust.mjs`)
writes `projects[<lane worktree>].hasTrustDialogAccepted`. Claude Code 2.1.312 keys trust — and the
`.mcp.json` server decisions — by the repository's CANONICAL root: a worktree's `.git` file is followed
through `commondir` to the main checkout ("Trusting it trusts that whole repository, including its
other worktrees"), and project permission rules apply only when that root is trusted explicitly.
Probed against an isolated `CLAUDE_CONFIG_DIR` copy: worktree-only → trust prompt; root trusted →
MCP prompt; root trusted + MCP servers decided → ready. The operator unblocked it by running
`claude` once in the portal and answering both prompts, which every lane then inherited.

**Refine decisions (2026-11-30).** The opt-in is `work.loop.autoApprove` in the per-person
`.aof/aof.config.local.json` (Q1); without it a lane stops on the trust prompt (Q2); an MCP server
nobody decided stops the lane, naming it (Q3). Technical defaults Q4–Q7 are in EXAMPLES.md.

**Shape as captured (superseded by the decisions above).**
- An opt-in key, off by default (e.g. `work.loop.autoApproveWorkspace`), whose adoption path is
  delivered with it — the fail-fast message names the key ([[opt-in-config-needs-adoption-path]]).
- When on: before a lane spawns, record trust under the canonical root and the MCP decisions the
  config declares. aof never invents which MCP servers to enable. Trusting the root also applies to
  the operator's own sessions in that checkout, which is why it is opt-in.
- When off: recognise the trust / MCP prompt on the lane's screen and fail fast with a coded reason
  and the exact remedy, instead of retrying a timeout three times.
- The existing per-worktree write is now dead weight on current Claude Code; decide whether it stays
  for older versions.
