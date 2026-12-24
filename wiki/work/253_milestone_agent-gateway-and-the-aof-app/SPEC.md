---
type: milestone
delivery: acceptance-criteria
number: 253
slug: agent-gateway-and-the-aof-app
title: "The AOF app runs a local agent gateway"
status: in-progress
owner: product-owner
created: 2026-12-24
updated: 2026-12-24
schema: 1
aofVersion: 0.1.0
depends: []
---
# 253 · The AOF app runs a local agent gateway

## Objective

One local service starts and drives `claude` and `codex` for any program on the machine. The desktop
app runs that service, shows whether it is running, and is installed, started and stopped with
`aof app`, because it now runs more than the mesh.

## Scope

In scope:

- **The gateway.** `packages/agent-gateway` holds the code that starts and drives the agents.
  `apps/agent-gateway` serves it over gRPC, and `packages/agent-gateway-client` is how a program
  reaches it. A Unix socket on macOS and Linux, loopback and a token on Windows.
- **Where sessions run.** `agentGateway` in the machine's own `~/.aof/aof.config.json` chooses
  `integrated` (the default, optionally naming a module) or `grpc`. A failure never falls back to the
  other mode. A project's config cannot set it.
- **The app's commands.** `aof app install`, `aof app run` and `aof app stop` replace
  `aof mesh desktop install|run|stop`. The old commands refuse and name the new one.
- **Install means ready.** `aof app install` also registers the app to start at login, on macOS and
  Windows. `--no-autostart` removes that. With no artifact named, it uses the app already in place.
- **A quiet login.** Login starts the app in the tray or menu bar with no window, and on Windows with
  no console beside it. `aof app run` opens the window.
- **The app shows the gateway.** The window and the tray menu both say whether the gateway is
  running, restarting or stopped.
- **The gateway stays small.** Architecture tests hold the packages, modules and calls the service
  uses to a named list, so growing it is a deliberate edit.

Out of scope:

- A Windows service: refused by 126/ADR-007 §5, because a service runs outside the login session,
  where `claude` is signed out, and it cannot show a window or tray icon. The operator asked for one
  on 2026-12-24 and, given those reasons, went ahead with login start on Windows as on macOS.
- Board conversations, one-shot model questions and the human terminal through the gateway.
- Detaching from a session and attaching again.
- Moving the gateway to its own repository.

## Stories

Written after the build, from commit `d4421854`.

- [ ] `00_story_one-gateway-runs-the-agents` — One gateway runs the agents.
- [ ] `01_story_choose-where-sessions-run` — Choose where sessions run.
- [ ] `02_story_aof-app-commands` — The app has its own commands.
- [ ] `03_story_the-app-starts-quietly-at-login` — The app starts quietly at login.
- [ ] `04_story_the-app-shows-the-gateway` — The app shows the gateway.
- [ ] `05_story_the-gateway-stays-small` — The gateway stays small.

## Dependencies

- 126/ADR-007 and 175/ADR-002 to ADR-004: how the app is installed and started on each platform.
