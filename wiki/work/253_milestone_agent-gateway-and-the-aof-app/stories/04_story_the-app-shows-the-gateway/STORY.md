---
type: story
number: 04
slug: the-app-shows-the-gateway
title: "The app shows the gateway"
parent: 253
status: in-progress
owner: product-owner
created: 2026-12-24
updated: 2026-12-24
schema: 1
aofVersion: 0.1.0
depends: []
reads: [apps/desktop/ui/README.md]
files: [apps/desktop/crates/app/src/main.rs, apps/desktop/crates/app/src/supervisor.rs, apps/desktop/crates/core/src/read_only_inventory.rs, apps/desktop/crates/core/src/resolve.rs, apps/desktop/crates/core/src/status.rs, apps/desktop/crates/core/src/supervision.rs, apps/desktop/crates/core/src/tray_menu.rs, apps/desktop/package.json, apps/desktop/ui/README.md, apps/desktop/ui/app.js, apps/desktop/ui/styles.css, apps/desktop/ui/tray.html, packages/mesh/src/commands/identity.mjs]
---
# 253/04 · The app shows the gateway

## User story

As an AOF user, I want the app to run the gateway and say whether it is running, so that I can tell at a glance whether agent sessions can start.

## Tasks

- [ ] `tasks/00_run-and-show.feature` — Run the gateway and show its state

## Notes

Written after the build, from commit `d4421854`. What covers each task:

- `00`: `packages/core/test/agent-gateway.test.mjs`: "the desktop app is told to run the service unless…"
- `00`: `apps/desktop/crates/core/src/tray_menu.rs`: `the_agent_gateway_state_is_on_every_menu`
- `00`: `apps/desktop/crates/core/src/status.rs`: `the_agent_gateway_is_wanted_only_on_an_explicit_yes`

The `@manual` scenarios have not been run.
