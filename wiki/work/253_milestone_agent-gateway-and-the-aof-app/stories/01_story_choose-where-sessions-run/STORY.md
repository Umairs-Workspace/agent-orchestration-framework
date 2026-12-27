---
type: story
number: 01
slug: choose-where-sessions-run
title: "Choose where sessions run"
parent: 253
status: done
owner: product-owner
created: 2026-12-24
updated: 2026-12-24
schema: 1
aofVersion: 0.1.0
depends: []
reads: [packages/agent-gateway-client/schema/connection.schema.json, packages/agent-gateway-client/README.md]
files: [packages/agent-gateway-client/schema/connection.schema.json, packages/agent-gateway-client/src/connection.mjs, packages/agent-gateway-client/test/connection.test.mjs, packages/core/src/application/agent-gateway.mjs, packages/core/src/application/assemble.mjs, packages/core/src/application/session-driver.mjs, packages/core/test/agent-gateway.test.mjs]
---
# 253/01 · Choose where sessions run

## User story

As the owner of a machine, I want one setting to decide whether AOF runs agents itself or through the gateway, so that I can switch, or plug in something else later, without changing code.

## Tasks

- [x] `tasks/00_pick-the-mode.feature` — Pick the mode in the machine's config
- [x] `tasks/01_fail-by-name.feature` — Fail by name and never fall back

## Notes

Written after the build, from commit `d4421854`. What covers each task:

- `00`: `packages/core/test/agent-gateway.test.mjs`
- `00`: the same file, "a project's own setting is ignored…", added at verify for the last scenario
- `00`: `packages/agent-gateway-client/test/connection.test.mjs`
- `01`: `apps/agent-gateway/test/service.test.mjs`: "with no gateway the run fails by name…"
- `01`: `packages/core/test/agent-gateway.test.mjs`: "a setting that is not understood…" and "a module that cannot be used…"
