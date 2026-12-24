---
type: story
number: 03
slug: the-app-starts-quietly-at-login
title: "The app starts quietly at login"
parent: 253
status: in-progress
owner: product-owner
created: 2026-12-24
updated: 2026-12-24
schema: 1
aofVersion: 0.1.0
depends: []
reads: [apps/desktop/README.md]
files: [apps/desktop/crates/app/src/main.rs, apps/desktop/crates/app/tauri.conf.json, apps/desktop/crates/app/tauri.macos.conf.json, apps/desktop/crates/core/src/launch.rs, apps/desktop/crates/core/src/lib.rs, packages/mesh/src/commands/desktop-launch-agent.mjs, packages/mesh/src/commands/desktop-layout.mjs, packages/mesh/src/commands/desktop.mjs, test/mesh/desktop/mesh-desktop-autostart.test.mjs, test/mesh/desktop/mesh-desktop-dispatch.test.mjs, test/mesh/desktop/mesh-desktop-run.test.mjs]
---
# 253/03 · The app starts quietly at login

## User story

As an AOF user on macOS or Windows, I want the app running after I log in without opening anything, so that the mesh and the gateway are there when I need them.

## Tasks

- [ ] `tasks/00_start-at-login.feature` — Start at login with no window

## Notes

Written after the build, from commit `d4421854`. What covers each task:

- `00`: `test/mesh/desktop/mesh-desktop-autostart.test.mjs`
- `00`: `test/mesh/desktop/mesh-desktop-dispatch.test.mjs`: "`aof app install` starts the app at login by default…"
- `00`: `test/mesh/desktop/mesh-desktop-run.test.mjs`: E4, E5 and "a start launchd refuses…"
- `00`: `apps/desktop/crates/core/src/launch.rs`: the choice of window or tray
- `00`: On 2026-12-24 a debug build of the real app was started by hand on macOS in a throwaway home. With the login flag no window opened, and opening the running app showed it. No real login has been tried.

The `@manual` scenarios have not been run.
