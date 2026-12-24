---
type: story
number: 05
slug: the-gateway-stays-small
title: "The gateway stays small"
parent: 253
status: in-progress
owner: product-owner
created: 2026-12-24
updated: 2026-12-24
schema: 1
aofVersion: 0.1.0
depends: []
reads: [test/arch/gateway/acd-agent-gateway-stays-small.test.mjs]
files: [apps/agent-gateway/package.json, apps/agent-gateway/src/runtimes.mjs, packages/agent-gateway/src/claude-transcripts.mjs, packages/work/package.json, packages/work/src/observe.mjs, scripts/test.mjs, test/arch/gateway/acd-agent-gateway-stays-small.test.mjs, test/arch/gateway/index.mjs]
---
# 253/05 · The gateway stays small

## User story

As the maintainer, I want any growth of the gateway to be a deliberate change, so that it can still move to its own repository later.

## Tasks

- [ ] `tasks/00_hold-the-boundary.feature` — Hold the gateway to a named list

## Notes

Written after the build, from commit `d4421854`. What covers each task:

- `00`: `test/arch/gateway/acd-agent-gateway-stays-small.test.mjs`
