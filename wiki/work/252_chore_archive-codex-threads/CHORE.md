---
type: chore
number: 252
slug: archive-codex-threads
title: "Automatically archive finished AOF threads in Codex"
status: done
owner: developer
created: 2026-12-22
updated: 2026-12-24
depends: []
schema: 1
aofVersion: 0.1.0
---
# 252 · Automatically archive finished AOF threads in Codex

## Intent

AOF leaves background runs in the Codex sidebar with raw JSON titles. Give active threads
readable names and automatically archive them once AOF no longer needs to resume them.

## Definition of Done

- [x] New AOF threads show the item and phase in Codex, for example `AOF · 405/05 · Review`.
- [x] By default, AOF archives its finished threads after recording the result and confirming
      that no run still needs them. The history remains recoverable in Codex.
- [x] Active runs, pending questions and sessions needed for fixes or recovery remain resumable.
      Each independent review still starts in a fresh thread.
- [x] `aof sessions cleanup` can preview and archive eligible threads from earlier runs,
      including those missed after a crash. It checks recorded Codex session IDs for the
      current project and skips uncertain matches, even if a title looks like AOF JSON.
- [x] An archive failure leaves the phase result intact and reports a warning. A later cleanup
      retries missed threads and safely skips those already archived.
- [x] Automated tests cover naming, automatic archival, resumption, repeated cleanup and
      protection of unrelated chats. Document the preview and cleanup commands.
- [x] `aof work validate` passes.

## Notes

Verified with an isolated Codex home and a synthetic review thread. A running record
was excluded. Completing it through AOF's run transition archived the thread and
the next preview reported `already-archived`. A separate preview, apply and repeat
left exactly one archived rollout. The real project preview changed no chats.

The Codex, CLI routing, runtime phase and core application suites passed all 192 cases.
The packaging suite passed 15 of 16. AOF reproduced the remaining import allow-list
failure for `packages/work/src/commands/plan-steps.mjs` on the base commit `d4421854`.
