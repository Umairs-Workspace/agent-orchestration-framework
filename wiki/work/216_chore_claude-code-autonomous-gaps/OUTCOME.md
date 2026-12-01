# 216 · Close the Claude Code gaps in autonomous mode — Outcome

## Delivered

### `/aof:autonomous` outlives the foreground Bash limit
The Claude command launches `aof work loop … --autonomous` with `run_in_background` and reports the shell's own end stop from its output once the exit notification arrives, so a loop longer than ten minutes ends at the loop's stop, not at the tool's timeout.

### Every autonomous block bounds `AskUserQuestion` and names the permission mode
Refine, continue and verify's `--autonomous` prose and the driven session's `AUTONOMOUS_NEEDS_INPUT_INSTRUCTION` permit `AskUserQuestion` only at the end stop, for a question that completely blocks; each Claude command's block says an unattended interactive session needs Claude Code's auto permission mode; the launch without the flag is byte-identical.

### Autonomous decisions cite a real session
The decision prose and the `DECISIONS.md` template have `Taken` and chat evidence read `run $AOF_RUN_ID` in a driven session and `session $CLAUDE_CODE_SESSION_ID <instant>` in an interactive Claude Code session.

### Refine states each autonomous instruction once
The `--all` section and its hand-back each render a single `--autonomous` line across the Claude and Codex renderings with the examples add-ons on, and a spawned `aof-product-owner` agent is told the run is autonomous, so it returns its questions instead of asking them.

### The work-stream golden lane no longer reads the machine's claude config
`test/golden/fixtures/work-stream/run-case.mjs` points `AOF_TEST_CLAUDE_HOME` at each case's home, so the doctor baselines' `auto-approve-undeclared` warning no longer depends on the live `~/.claude.json`.
