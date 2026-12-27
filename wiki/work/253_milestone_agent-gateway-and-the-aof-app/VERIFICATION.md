---
doc: verification
updated: 2026-12-24
---
# 253 · The AOF app runs a local agent gateway — Verification

Checked on 2026-12-24 at `fc84195a`, plus the one test F-02 added, on an arm64 Mac with Node 26.7.0 and
Claude Code 2.1.353.

## Verification evidence

### All stories — automated

- **`node --test` over the native files** of `apps/agent-gateway`, `packages/agent-gateway-client`,
  `packages/agent-gateway` and `packages/core/test/agent-gateway.test.mjs`: 73 passed, 0 failed, 0 skipped.
  With F-02's test added, `agent-gateway.test.mjs` alone: 11 passed.
  `verifies → 00/tasks/00, 00/tasks/01, 01/tasks/00, 01/tasks/01, 04/tasks/00`
- **`aof test`** over the gateway architecture suite, the install, run, dispatch and autostart desktop
  suites, and the runtime-session, Codex app-server and Codex discovery suites: 8 suites, exit 0. A named
  run, not a gate.
  `verifies → 02/tasks/00, 03/tasks/00, 05/tasks/00`
- **`cargo test -p mesh-desktop-core`**: 148 passed, including the login-start, tray-menu and
  gateway-wanted cases. `verifies → 03/tasks/00, 04/tasks/00`

### 02 — the commands, run for real

- `aof app` listed `install`, `run` and `stop`. `aof mesh desktop install|run|stop` each exited 1 and
  named its `aof app` command. `aof app run` in an empty home exited 1 and named `aof app install`.
  `verifies → 02/tasks/00_install-run-stop.feature`

### 05 — each kind of growth, planted

In a disposable worktree each was planted alone. Only its own check failed, and it named the planted thing.
`verifies → 05/tasks/00_hold-the-boundary.feature`

| Planted | Named in the failure |
| --- | --- |
| a dependency in `apps/agent-gateway/package.json` | `planted-dep` |
| a module imported by `service.mjs` | `apps/agent-gateway/src/planted.mjs` |
| an `rpc` in the `.proto` | `PlantedCall` |
| a second importer of the service, in `packages/mesh` | `packages/mesh/src/planted-host.mjs` |

### 00 — a signed-in `claude` through the service (`@manual`): PASS for `claude`

- Procedure: `aof mesh gateway --serve` in an isolated `AOF_GLOBAL_HOME` whose config sets `mode: grpc`.
  AOF's assembled session driver then ran one session in a new folder, with the trust function and the
  5-second ready delay that AOF's own callers pass. It did not go through a loop or a mesh assignment.
- Result: `done` in 16.7 s. The session id arrived at 1.3 s. Output arrived in 70 chunks between 0.2 s
  and 16.6 s. The gateway logged the start and end, exited 0 on SIGTERM, and removed its socket.
- Three earlier attempts did not finish, because the check itself left out the trust function and then
  the ready delay. Each was cancelled, and each time the gateway ended its session.
  `verifies → 00/tasks/00_drive-a-session.feature`

### 04 — the built app on macOS (`@manual`): partly checked

- A debug build ran in a throwaway home. It started `aof mesh gateway --serve` itself, replaced a killed
  gateway within about a second, and on SIGTERM exited leaving no child process and no socket.
- Not checked: the window's stop and start control, and what the window and the tray menu say. This
  session had neither accessibility nor screen-capture permission.
  `verifies → 04/tasks/00_run-and-show.feature`

### Not run

| Story | Check | Why |
| --- | --- | --- |
| 00 | a signed-in `codex` session | `codex` is not installed on this Mac |
| 00 | the gateway on Windows | no Windows machine here |
| 03 | a real login on macOS | needs a person to log out and in, with the app installed |
| 03 | a real login on Windows | no Windows machine here |
| 04 | the window and tray on macOS | needs a person at the screen |
| 04 | the window and tray on Windows | no Windows machine here |
| 253 | the full regression gate | not spent while three stories are open, because the milestone cannot be accepted yet |

## Findings

| id | observed | type | severity | triage | routed to | status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | With `mode: grpc`, archiving finished Codex threads (252) always fails: the gateway client has no `cleanupThreads`. The failure is reported as a degrade that suggests `aof sessions cleanup --apply`, which has the same limit. `README.md` states that a gateway must support it. Recall found no earlier finding. | gap | low | non-blocker | backlog `story_the-gateway-archives-codex-threads` | open |
| F-02 | 01's scenario "A project cannot change where sessions run" had no test: the one it cited never gave a project a config. The five earlier findings recalled concern other scenarios. | test gap | medium | fixed at verify | `packages/core/test/agent-gateway.test.mjs`: "a project's own setting is ignored…". With the code changed to honour a project's setting, it fails with `project` in place of `remote`. | closed |

## Accept decision

- **253/01, 253/02, 253/05: accepted**, 2026-12-24. Every scenario has passing evidence.
- **253/00, 253/03, 253/04: not accepted.** No check failed. They stay `in-review` until the checks under
  "Not run" are done.
- **253: open**, until those three are accepted and the full regression gate passes.
