---
type: chore
number: 216
slug: claude-code-autonomous-gaps
title: "Close the Claude Code gaps in autonomous mode"
status: not-started
owner: developer
created: 2026-11-30
updated: 2026-11-30
depends: []
schema: 1
aofVersion: 0.1.0
---
# 216 · Close the Claude Code gaps in autonomous mode

## Intent

Milestone 213 was proven live only where `aof work loop --autonomous` drives Claude workers. The
`/aof:autonomous` wrapper and the `--autonomous` commands run inside a Claude Code session can still
stall, or park an item for no reason. They can stall on the Bash timeout, on `AskUserQuestion`, or
on a permission prompt. This chore tightens the Claude renderings so the walk-away promise holds
there as well.

## Definition of Done

- [ ] **`/aof:autonomous` survives a multi-hour loop.** The Claude command runs
      `aof work loop … --autonomous` with `run_in_background` and reports the shell's output once
      the exit notification arrives, rather than as a foreground Bash call that the tool's
      10-minute limit can end. One live `/aof:autonomous <NN> --max-attempts 1` in Claude Code on a
      fixture repository reaches the loop's own end stop, and the run id is recorded below.
- [ ] **`AskUserQuestion` is named in every autonomous block.** In refine, continue and verify's
      `--autonomous` prose, and in `AUTONOMOUS_NEEDS_INPUT_INSTRUCTION`
      (`packages/execution/src/session-driver.mjs`), add one sentence: never call
      `AskUserQuestion` except at the end stop, for a question that completely blocks. FF-21303
      still passes, because the launch without the flag is byte-identical.
- [ ] **The permission mode is named.** Each Claude command's `--autonomous` block says that
      walking away from an interactive session needs Claude Code's auto permission mode, because
      the session otherwise stops at its first permission prompt. Loop workers already launch with
      `--permission-mode auto`.
- [ ] **`Taken` and chat evidence name a real session.** The decision prose and the
      `DECISIONS.md` template (`packages/acd/assets/templates/milestone/DECISIONS.md`) say to use
      `run $AOF_RUN_ID` in a driven session and `session $CLAUDE_CODE_SESSION_ID <instant>` in an
      interactive Claude Code session.
- [ ] **`refine.md` gives each `--autonomous` instruction once.** The `--all` section and the
      hand-back each carry a single autonomous line. Today the core command and the examples
      add-ons (`discovery` and `operator-aware`, Claude and Codex) each add one. Drop
      "Without the flag, use the following end review", which the end-review text after it
      contradicts.
- [ ] **A spawned product-owner agent is told.** With `work.agents.productOwner: "agent"`, refine
      tells the `aof-product-owner` agent it spawns that the run is autonomous. Under the flag that
      agent returns its questions and never calls `AskUserQuestion` itself.
- [ ] Sources are edited, never the rendered files. Edit the command assets and the
      specification-by-example add-ons, run `aof work update`, and refresh the golden baselines.
      `test/bundle/refine-autonomous-prose.test.mjs` and
      `test/bundle/continue-verify-autonomous-prose.test.mjs` assert the new sentences.
- [ ] The focused suites pass: the bundle, golden and loop suites touched above, plus
      FF-21301–21304 (`aof test <suites> --reason`).
- [ ] `aof work validate` is green (no regression)

## Notes

- Source: the review of 213's delivery on Claude Code, 2026-11-30, after 213 was accepted and
  committed (`b9b1086c`).
- **Related, and not in scope:** `215_story_auto-approve-workspace`. That story covers loop
  workers stuck on Claude's folder-trust and `.mcp.json` prompts, which nobody can answer. It is
  the loop-worker counterpart to the permission item above. It is story-sized, because it adds an
  opt-in key that needs an adoption path, so it stays a story. An unattended autonomous loop on a
  repository never opened in `claude` needs both this chore and that story.
- Codex and OpenCode renderings change only where they share a source with Claude, as with the
  duplicated add-on lines. Their own ask tools are out of scope here.
