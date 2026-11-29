---
type: chore
number: 211
slug: lane-opened-before-its-checkout-finished
title: "A dispatch lane is handed out only once git has finished checking it out"
status: not-started
owner: developer
created: 2026-11-29
updated: 2026-11-29
depends: []
schema: 1
aofVersion: 0.1.0
---
# 211 · A dispatch lane is handed out only once git has finished checking it out

## Intent

`aof work loop 38 --resume` in a large repository halted `lane-open-failed`
(`work:dispatch:lane-ref-unresolved`) three times on 2026-11-29. A lane checkout there takes about
75 s on Windows, longer than the 30 s git bound. The timeout killed only Git for Windows' `cmd\git.exe`
launcher, so the real `git worktree add` went on writing. The race door then read the half-written
directory as a lost race and handed it out as `reused`, and the ref check ran before the story's
files were on disk. This chore closes that path. `work.loop.refine` also gains `whole_item`, the
spelling that matches `refine_first`, so a value written by analogy no longer falls back to
`per-story` without saying so.

## Definition of Done

- [x] `git worktree add` carries the five-minute bound `commit` has; every other verb keeps 30 s
      (`gitTimeoutMs`, `packages/execution/src/worktrees.mjs`).
- [x] A killed or signalled `worktree add` throws `worktree-add-interrupted`, naming the path and the
      `git worktree remove --force` way out, and the prepare step never runs on it. A refusal from git
      itself still throws `worktree-add-failed`.
- [x] The dispatch race door treats only `worktree-add-failed` as a lost race. An interrupted add
      propagates and halts `lane-open-failed` with producer `work:dispatch:worktree-add-interrupted`.
- [x] Every door waits, bounded at five minutes, while the lane's worktree lock reads
      `initializing`, and refuses `dispatch-lane-checkout-incomplete` past the bound. Any other lock
      reason, or no lock, opens the lane as before.
- [x] `work.loop.refine: "whole_item"` and `--refine whole_item` resolve to `whole-item`. The flag's
      refusal names every accepted spelling, and the usage, flag description and `docs/acd.md` name
      `whole_item`.
- [x] The runtime audit is re-stamped for every audited file touched, and the boundary check reports
      no findings.
- [x] The focused suites are green: `packages/execution/test/worktrees.test.mjs` and
      `packages/work-loop/test/dispatch.test.mjs` (native), plus the loop-bounds, loop refusal,
      FF-14302, application-assembly and dispatch-lane suites.
- [x] `aof work validate` is green (no regression)

## Notes

Measured on a downstream repository, loop log `loop-diag.38.2026-11-29T01-27-26-968Z.log`. All three
lane branches were created at 01:32:39, the open answered `reused` at 01:33:40, the lanes'
`reset: moving to HEAD` landed at 01:33:54–01:34:12, and the halt came at 01:34:04. A Windows-PATH
`git` resolves to `C:\Program Files\Git\cmd\git.exe`. The interrupted tree is deliberately left in
place: a locked tree that is still being written is one `git worktree remove --force` refuses. No
process-tree kill was added, because `taskkill /T` is what fails under WMI quota exhaustion on this
machine, and the lock check covers the case without one.

The 208 case in `packages/work-loop/test/dispatch.test.mjs` was already red on Windows at 7c64764b: it
asserted POSIX path literals against a work dir composed with `path.join`. It is fixed here, in the
same file.
