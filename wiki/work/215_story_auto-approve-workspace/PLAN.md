# 215 · Build plan

## Mechanism

Two seams, one key.

**The screen stops it (tasks 01, 04).** `trust` moves from `consent` to `fail` in the screen
registry, so the door says `blocked` on the first settled frame that draws the dialog and the driver
stops `failed / blocked_screen` with `screen.id` set. That reason is already non-retryable, so the
loop halts `run-not-retryable` on attempt 1. Record `trust.permissions.json` from the installed
claude before touching the registry: no entry without a recording. With no consent left in the real
registry, the consent path in `session-screen.mjs` stays for the injected-registry tests that prove
it. Removing it is a separate decision. The halt line's remedy follows `notePermissionHalt`: when
the halted run's `failureReason` is `blocked_screen` and its screen is `trust` or `mcp-approval`,
compose the remedy from the lane's canonical root, the undecided servers (`.mcp.json` names minus
the root's recorded decisions minus the opt-in's lists), and the `aof work auto-approve` line.

**The pre-write answers it (task 02).** `createClaudeTrust` gains one function beside
`ensureWorktreeTrusted`: it resolves the root (Q7), then in ONE read-modify-rename of claude's
config writes `hasTrustDialogAccepted` and the named enable/decline entries under the root key. It
never removes or moves an existing decision. Where the opt-in and claude's recorded decision
disagree, the recorded one stands and a `claude-trust` degrade names the server. This is a builder
default, not a contract line. The lane path's `trustWorktree` (work-loop `drive.mjs`) calls the
worktree write as today, then the root write only when `work.loop.autoApprove` resolves on. Resolve
the key from the lane's workspace: `findLocalConfig` already reaches the main checkout's local file
from a worktree.

**The key (tasks 00, 03).** `work.loop.autoApprove` resolves in `loop-bounds.mjs` to a frozen value,
`null` when malformed (launch refuses `loop-bound-unresolved`), or off when unset. Add it to
`LOCAL_CONFIG_KEYS`. In the project file, flag it in config-inspect the way
`config-mesh-machine-key` flags a machine key, and make the resolver ignore the project layer. The
verb is a read-merge-write of the local file only. The doctor finding reads claude's config through
the same `claude-trust` reader (honouring `AOF_TEST_CLAUDE_HOME`), never a second parser.

## Verification

Run the focused suites through `aof test <suites> --reason` (TESTING.md). Never run a suite without
`AOF_TEST_CLAUDE_HOME`/`AOF_GLOBAL_HOME` isolated. The end-to-end check is task 04 on this MacBook:
a never-opened fixture repository halts on attempt 1, then runs once `aof work auto-approve` has
named its servers, both against an isolated claude config.

## Out of scope

- Mesh-dispatched assignments on another node. Their trust now also stops by name (the registry is
  shared), and their remedy is to answer once in claude at that node's checkout. No opt-in reaches
  a node's aof-managed clone.
- The board's human terminal (`terminal-ws.mjs`, `board-serve.mjs` `trustCwd`): a person is
  present to answer.
- Choosing "No, continue without these permissions" on the operator's behalf.
