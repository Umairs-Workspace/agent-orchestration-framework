# @aof/agent-gateway

Starts and drives coding-agent CLIs (`claude`, `codex`) on this machine and reports what they did.
It was split out of `@aof/execution` so it can later move to its own repository. AOF runs it in-process,
or through the local gRPC service in [apps/agent-gateway](../../apps/agent-gateway/README.md), which
callers reach with [@aof/agent-gateway-client](../agent-gateway-client/README.md). Nothing in it knows
about work items, run records, the mesh or the board.

## What it owns

| Module | What it does |
| --- | --- |
| `runtime-session` | The one door for a supervised run: `createRuntimeSession({ adapters }).drive(brief, options)`, plus `capabilities`, `inspectCapabilities` and `canResume`. Also the Claude adapter and the session deadline. |
| `session-driver` | Drives an interactive `claude` in a PTY: launch arguments, typing the command, watching the transcript, detecting completion and questions, ending the process tree. |
| `codex-app-server`, `codex-protocol-profile`, `codex-events` | Drives `codex` through its App Server over stdio: version probe, thread and turn lifecycle, native review events, usage. `codex-executable` and `codex-process-environment` (not exported) find the binary and build its PATH. |
| `conversation-session` | A long-lived stream-json `claude` per key, for a back-and-forth conversation. |
| `model-ask` | One question to one model process, with a time limit. |
| `pty`, `providers` | The lazy `node-pty` loader and spawn factory, and binary resolution per provider. |
| `terminal/screen`, `terminal/session-screen`, `terminal/claude-screens` | A headless screen model and the rules that read Claude's screens (ready, consent, blocked). |
| `claude-transcripts` | Finds a session's transcript, and reads its last turn and the question it is waiting on. `@aof/work/observe` uses these readers too. |
| `claude-trust` | Marks a folder trusted in Claude's own settings before a session starts in it. |
| `session-attachment` | The predicate that scrubs a parent session's and an IDE's environment keys from a child launch. |

Factories perform no I/O. `node-pty` and `@xterm/headless` load lazily.

## What it may import

Node builtins, its two third-party dependencies, its own modules, and three shared leaves:
`@aof/contracts/loop-bounds`, `@aof/contracts/tui-ready` and `@aof/foundation/awake-clock`.
It imports nothing from `@aof/execution`, `@aof/work`, `@aof/mesh`, `@aof/server` or core.

Three checks hold this. `test/arch/gateway/acd-agent-gateway-stays-small.test.mjs` lists the dependencies,
loaded modules and calls of the whole gateway. `test/bundle/yarn-installation.test.mjs` lists every import each file may
make, and `node scripts/workspace-boundaries.mjs` checks declared dependencies and exports. The list
may shrink. Adding an `@aof/*` entry to it is a decision, because each one is something the package
must carry or replace when it leaves this repository.

## What its callers still supply

The package is import-clean, but its in-process interface is not yet narrow. Callers pass these in as
functions. Over the service, `@aof/agent-gateway-client` turns them into messages and
`apps/agent-gateway/src/runtimes.mjs` supplies the rest from `@aof/execution`. Those
imports have to go before the gateway can leave this repository:

- **Launch policy** (`composePhaseBriefInput`, `resolveExecution`, `validateExecutionEnvelope`, the
  telemetry attribution builder). They belong to the caller, and should arrive as resolved data
  (the text to send, the model and effort to use), not as functions.
- **Live handles and awaited callbacks** in the `drive` options: `onPtyLive(kill, write)`,
  `onProcessLive(child)`, `onOutputChunk`, and the `onIdentity` / `onQuestion` / `onActivity` /
  `onUsage` callbacks the session waits on. Over the service these are cancel, input and output
  messages and an acknowledged event stream.

The brief also still carries AOF's own vocabulary (`itemRef`, `phase`, `procedure`).

## What is not here

Run records and transitions, spend, heartbeats, runtime and model selection, worktrees, bounded
non-agent processes and the terminal-session registry stay in `@aof/execution`.

## Tests

`yarn workspace @aof/agent-gateway test`. The suites run against stand-in executables in
`test/fixtures` and start no real agent. Some build the adapter through core's assembled services
and take selection from `@aof/execution`; that reach is test-only.
