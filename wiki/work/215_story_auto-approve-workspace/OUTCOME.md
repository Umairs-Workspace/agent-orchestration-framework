# 215 · A workspace can opt in to auto-approving claude's repository prompts — Outcome

## Delivered

### A prompt no one can answer stops the lane by name
A loop lane whose claude draws the folder-trust or MCP-approval dialog settles `failed (blocked_screen: trust | mcp-approval)` on attempt 1, within seconds and with no keys sent. The loop halts `run-not-retryable` with a line that names the folder, any undecided servers, `aof work auto-approve` and `.aof/aof.config.local.json`, and the alternative of answering once in `claude`.

### The auto-approve opt-in
`work.loop.autoApprove` (`{ trust, mcpServers: { enable, decline } }`) is a per-person key that is honoured only from `.aof/aof.config.local.json`. In the committed config it is reported as `config-key-local-only` and ignored. A malformed value refuses the loop's launch as `loop-bound-unresolved`.

### The main checkout answered before a lane spawns
With the opt-in on, the lane path writes `hasTrustDialogAccepted` and the named MCP decisions under the repository's canonical root (a worktree's `.git` followed through `commondir`) before claude spawns. It never rewrites a decision already made. Without the opt-in, aof writes only the lane worktree's own trust entry, and never the main checkout's.

### Discovery and adoption
`aof work auto-approve [--trust] [--enable <s>] [--decline <s>] [--off]` read-merge-writes the opt-in in the main checkout's local file, from the checkout or from any lane worktree. `aof work doctor` warns `auto-approve-undeclared` before a loop starts in a workspace whose lanes would stop on a prompt.

## Assumptions

- **claude keys trust and `.mcp.json` decisions by the canonical root** — measured on 2.1.312 and 2.1.332. claude 2.1.332 moves the MCP decisions into `<root>/.claude/settings.local.json` on first start, and the readers check both places.
- **claude's config is `~/.claude.json`** (or `AOF_TEST_CLAUDE_HOME`). The pre-write does not follow `CLAUDE_CONFIG_DIR` (m215/F-03, m138/F-06).

## Gaps

### `CLAUDE_CONFIG_DIR` is not followed by the trust writes
- **Status:** open
- **Discharge condition:** `claude-trust.mjs` resolves claude's config through `CLAUDE_CONFIG_DIR` when it is set, for both the worktree write and the root write (m138/F-06).
With `CLAUDE_CONFIG_DIR` set, the opt-in writes to a file the operator's claude does not read, so lanes still stop by name.
