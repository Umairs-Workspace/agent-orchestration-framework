---
type: story
number: 02
slug: aof-app-commands
title: "The app has its own commands"
parent: 253
status: in-progress
owner: product-owner
created: 2026-12-24
updated: 2026-12-24
schema: 1
aofVersion: 0.1.0
depends: []
reads: [.claude/rules/build-deploy-restart.md]
files: [.claude/rules/build-deploy-restart.md, README.md, packages/core/src/application/bindings/commands/mesh/contribution.mjs, packages/core/src/application/bindings/commands/mesh/desktop.mjs, packages/core/src/cli.mjs, packages/mesh/src/commands/contribution.mjs, packages/mesh/src/commands/desktop.mjs, packages/mesh/src/commands/rekey.mjs, test/mesh/desktop/index.mjs, test/mesh/desktop/mesh-desktop-autostart.test.mjs, test/mesh/desktop/mesh-desktop-dispatch.test.mjs, test/mesh/desktop/mesh-desktop-install.test.mjs, test/mesh/desktop/mesh-desktop-preflight-heartbeat.test.mjs, test/mesh/desktop/mesh-desktop-run.test.mjs, test/mesh/desktop/mesh-desktop-stop.test.mjs]
---
# 253/02 · The app has its own commands

## User story

As an AOF user, I want `aof app install`, `run` and `stop`, so that the app's commands match what it is now that it runs more than the mesh.

## Tasks

- [ ] `tasks/00_install-run-stop.feature` — Install, run and stop the app

## Notes

Written after the build, from commit `d4421854`. What covers each task:

- `00`: `test/mesh/desktop/mesh-desktop-dispatch.test.mjs`
- `00`: `test/mesh/desktop/mesh-desktop-install.test.mjs`: "with no artifact named…"
- `00`: `test/mesh/desktop/mesh-desktop-run.test.mjs`: "run before install refuses calmly…"
