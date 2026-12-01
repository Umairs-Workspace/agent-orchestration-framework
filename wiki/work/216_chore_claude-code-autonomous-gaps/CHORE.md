---
type: chore
number: 216
slug: claude-code-autonomous-gaps
title: "Close the Claude Code gaps in autonomous mode"
status: done
owner: developer
created: 2026-11-30
updated: 2026-12-01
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

- [x] **`/aof:autonomous` survives a multi-hour loop.** The Claude command runs
      `aof work loop … --autonomous` with `run_in_background` and reports the shell's output once
      the exit notification arrives, rather than as a foreground Bash call that the tool's
      10-minute limit can end. One live `/aof:autonomous <NN> --max-attempts 1` in Claude Code on a
      fixture repository reaches the loop's own end stop, and the run id is recorded below.
- [x] **`AskUserQuestion` is named in every autonomous block.** In refine, continue and verify's
      `--autonomous` prose, and in `AUTONOMOUS_NEEDS_INPUT_INSTRUCTION`
      (`packages/execution/src/session-driver.mjs`), add one sentence: never call
      `AskUserQuestion` except at the end stop, for a question that completely blocks. FF-21303
      still passes, because the launch without the flag is byte-identical.
- [x] **The permission mode is named.** Each Claude command's `--autonomous` block says that
      walking away from an interactive session needs Claude Code's auto permission mode, because
      the session otherwise stops at its first permission prompt. Loop workers already launch with
      `--permission-mode auto`.
- [x] **`Taken` and chat evidence name a real session.** The decision prose and the
      `DECISIONS.md` template (`packages/acd/assets/templates/milestone/DECISIONS.md`) say to use
      `run $AOF_RUN_ID` in a driven session and `session $CLAUDE_CODE_SESSION_ID <instant>` in an
      interactive Claude Code session.
- [x] **`refine.md` gives each `--autonomous` instruction once.** The `--all` section and the
      hand-back each carry a single autonomous line. Today the core command and the examples
      add-ons (`discovery` and `operator-aware`, Claude and Codex) each add one. Drop
      "Without the flag, use the following end review", which the end-review text after it
      contradicts.
- [x] **A spawned product-owner agent is told.** With `work.agents.productOwner: "agent"`, refine
      tells the `aof-product-owner` agent it spawns that the run is autonomous. Under the flag that
      agent returns its questions and never calls `AskUserQuestion` itself.
- [x] Sources are edited, never the rendered files. Edit the command assets and the
      specification-by-example add-ons, run `aof work update`, and refresh the golden baselines.
      `test/bundle/refine-autonomous-prose.test.mjs` and
      `test/bundle/continue-verify-autonomous-prose.test.mjs` assert the new sentences.
- [x] The focused suites pass: the bundle, golden and loop suites touched above, plus
      FF-21301–21304 (`aof test <suites> --reason`).
- [x] `aof work validate` is green (no regression)

## Delivery (2026-12-01, run 20261201T185243599Z-0000)

- **Live `/aof:autonomous`.** An interactive Claude Code session (`--permission-mode auto`) in a
  fresh fixture repository, holding milestone `00` with one authored story, ran
  `/aof:autonomous 00 --max-attempts 1`. The wrapper launched
  `aof work loop 00 --level L2 --cap 1 --autonomous` with `run_in_background: true` at 19:19:08 UTC
  and ended its turn. The loop exited at 19:30:12, eleven minutes later and past the foreground
  10-minute limit. The exit notification re-invoked the session, which read the output file and
  reported the shell's own end stop: `session-needs-input` at `00`, producer `driver:needs-input`,
  resume `aof work loop 00 --resume`. That stop was the milestone verify asking to commit before the
  regression gate. Runs: continue `20261201T191907649Z-0000` and verify
  `20261201T192525614Z-0001` on `00/00` (both `done`), and milestone verify
  `20261201T192841920Z-0000`, left waiting on its ask.
- **Refine's single autonomous lines.** The `--all` milestone bullet and the `--all` hand-back each
  render one `--autonomous` line. The four add-on duplicates (discovery and operator-aware, Claude
  and Codex) and "Without the flag, use the following end review" are gone.
- **Control amended.** `test/examples/refine-discovery-beat.test.mjs`'s `autonomousOf` ended at
  `<amendment_ratification>`, written before 213 inserted its separate `--autonomous` block inside
  that range. It now ends at that block's heading, so its "every `AskUserQuestion` paragraph is
  examples-gated" check reads the `--all` cascade it was written for. The core block's new
  `AskUserQuestion` rule is required by this chore and is not a business-question rule.
- **Fixed at the close: a golden lane read the machine's `~/.claude.json`.** 215's
  `auto-approve-undeclared` doctor check reads claude's trust config through `claude-trust`, which
  falls back to the real home. The work-stream golden lane did not isolate it, so whether 36
  doctor baselines carried the warning depended on this machine's live config. One run here
  warned and one did not. `test/golden/fixtures/work-stream/run-case.mjs` now sets
  `AOF_TEST_CLAUDE_HOME` to the case's home, which matches the committed baselines.
- **Suites.** The focused run (93 suites from `aof test --suggest`, every `test/arch/bundle`
  control, FF-21301–21304 and the worker-driver control) found 16 reds, all this chore's: a stale
  shipped manifest, one reworded pinned phrase and the control above. They were fixed and
  re-checked with `aof test --failed` (30 suites, 850 cases). Every golden lane then passed
  without `--update` (845 cases). `aof work validate` passes.
- **Pre-existing red, not this chore's:** `test/arch/practices/acd-off-renders-no-practice-prose.test.mjs`
  — "the entry's second sentence stands alone" (`aof test` labels it pre-existing).

## Accept decision (2026-12-01, aof:verify)

Accepted. Close criteria (ADR-003, chore): all nine `## Definition of Done` boxes are ticked, and
`aof work validate 216` reports `PASS — 216 is well-formed.` (the whole stream also passes). A
spot-check of the three named suites (`refine-autonomous-prose`, `continue-verify-autonomous-prose`,
`refine-discovery-beat`) is green on tree `ed2387f`. The red named under Delivery
(`acd-off-renders-no-practice-prose`) is not this chore's, and it is no longer red: a fresh run is
green both at `ba5fe183` (before this chore) and at the accept commit `8aece277`. `ba5fe183` (story
217's pin move, 19:38 UTC) fixed it after this chore's suite run. A grep of the rendered Claude
commands confirms each prose box: the end-stop `AskUserQuestion` rule, the auto permission mode and
the session citation appear in refine, continue and verify. `/aof:autonomous` has no `--autonomous`
block, because its loop workers already launch with `--permission-mode auto`.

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
