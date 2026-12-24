---
type: story
number: 00
slug: one-gateway-runs-the-agents
title: "One gateway runs the agents"
parent: 253
status: in-progress
owner: product-owner
created: 2026-12-24
updated: 2026-12-24
schema: 1
aofVersion: 0.1.0
depends: []
reads: [packages/agent-gateway-client/proto/agent_gateway.proto, apps/agent-gateway/README.md]
files: [apps/agent-gateway/README.md, apps/agent-gateway/package.json, apps/agent-gateway/src/index.mjs, apps/agent-gateway/src/listen.mjs, apps/agent-gateway/src/runtimes.mjs, apps/agent-gateway/src/service.mjs, apps/agent-gateway/src/session.mjs, apps/agent-gateway/test/conformance.test.mjs, apps/agent-gateway/test/service.test.mjs, apps/agent-gateway/test/support.mjs, packages/agent-gateway-client/README.md, packages/agent-gateway-client/generate-contract.mjs, packages/agent-gateway-client/package.json, packages/agent-gateway-client/proto/agent_gateway.proto, packages/agent-gateway-client/schema/connection.schema.json, packages/agent-gateway-client/src/client.mjs, packages/agent-gateway-client/src/connection.mjs, packages/agent-gateway-client/src/contract.generated.mjs, packages/agent-gateway-client/src/contract.mjs, packages/agent-gateway-client/src/runtime-adapter.mjs, packages/agent-gateway-client/test/connection.test.mjs, packages/agent-gateway/README.md, packages/agent-gateway/package.json, packages/agent-gateway/src/claude-transcripts.mjs, packages/agent-gateway/src/claude-trust.mjs, packages/agent-gateway/src/codex-app-server.mjs, packages/agent-gateway/src/codex-events.mjs, packages/agent-gateway/src/codex-executable.mjs, packages/agent-gateway/src/codex-process-environment.mjs, packages/agent-gateway/src/codex-protocol-profile.mjs, packages/agent-gateway/src/conversation-session.mjs, packages/agent-gateway/src/model-ask.mjs, packages/agent-gateway/src/providers.mjs, packages/agent-gateway/src/pty.mjs, packages/agent-gateway/src/runtime-session.mjs, packages/agent-gateway/src/session-attachment.mjs, packages/agent-gateway/src/session-driver.mjs, packages/agent-gateway/src/terminal/claude-screens.mjs, packages/agent-gateway/src/terminal/screen.mjs, packages/agent-gateway/src/terminal/session-screen.mjs, packages/agent-gateway/test/codex-app-server.suite.mjs, packages/agent-gateway/test/codex-discovery.suite.mjs, packages/agent-gateway/test/conversation-session.suite.mjs, packages/agent-gateway/test/driver.test.mjs, packages/agent-gateway/test/fixtures/claude-stand-in.mjs, packages/agent-gateway/test/fixtures/codex-app-server-v1.json, packages/agent-gateway/test/fixtures/codex-auto-review-profiles.json, packages/agent-gateway/test/fixtures/stand-in-claude.mjs, packages/agent-gateway/test/index.mjs, packages/agent-gateway/test/model-ask.suite.mjs, packages/agent-gateway/test/runtime-session.suite.mjs, packages/agent-gateway/test/screen.test.mjs, packages/core/src/application/bindings/commands/mesh/gateway.mjs, packages/execution/README.md, packages/execution/package.json, packages/execution/src/runtime-events.mjs, packages/execution/src/session-model.mjs, packages/execution/test/index.mjs, packages/execution/test/runtime-events.suite.mjs, packages/execution/test/session-model.suite.mjs, packages/execution/test/terminals.test.mjs, packages/mesh/src/commands/gateway.mjs, packages/server/README.md, packages/server/package.json, packages/server/src/terminal-ws.mjs]
---
# 253/00 · One gateway runs the agents

## User story

As a developer of local tools, I want one local service that starts and drives `claude` and `codex`, so that any of my programs can run an agent session without its own copy of that code.

## Tasks

- [ ] `tasks/00_drive-a-session.feature` — Drive a session through the gateway
- [ ] `tasks/01_serve-this-user-only.feature` — Serve only the user who started it

## Notes

Written after the build, from commit `d4421854`. What covers each task:

- `00`: `apps/agent-gateway/test/conformance.test.mjs`: every case runs through each route. The Claude case uses the real driver in a real terminal against a stand-in `claude`.
- `00`: `apps/agent-gateway/test/service.test.mjs`: "a client that goes away stops its session"
- `01`: `apps/agent-gateway/test/service.test.mjs`
- `01`: `packages/core/test/agent-gateway.test.mjs`: "`aof mesh gateway --serve` serves while sessions stay integrated…"

The `@manual` scenarios have not been run.
