---
type: story
number:
slug: the-gateway-archives-codex-threads
title: "Finished Codex threads are archived when sessions run through the gateway"
status: not-started
owner: product-owner
created: 2026-12-24
updated: 2026-12-24
schema: 1
aofVersion: 0.1.0
reads: []
files: []
---
# Finished Codex threads are archived when sessions run through the gateway

## User story

As an AOF user whose sessions run through the agent gateway, I want finished Codex threads archived as they are when AOF runs them itself, so that switching mode does not fill my Codex history.

## Tasks

## Notes

- From m253/F-01. With `agentGateway` mode `grpc`, `cleanupThreads` throws "The configured agent gateway does not support Codex thread cleanup." (`packages/core/src/application/agent-gateway.mjs`), because the client in `packages/agent-gateway-client/src/runtime-adapter.mjs` has no such call.
- The warning suggests `aof sessions cleanup --apply`, which has the same limit in this mode.
- A new call has to be added to the named list in `test/arch/gateway/acd-agent-gateway-stays-small.test.mjs`.
