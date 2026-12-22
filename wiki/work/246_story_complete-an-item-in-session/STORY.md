---
type: story
number: 246
slug: complete-an-item-in-session
title: "One command completes a work item in the session you are in"
status: in-progress
owner: product-owner
created: 2026-12-22
updated: 2026-12-22
schema: 1
aofVersion: 0.1.0
reads: [packages/acd/assets/commands/start.md, packages/acd/assets/commands/generate-goal.md, packages/acd/assets/bundle.json, packages/work/src/acceptor/spec-evidence.mjs, packages/work/src/acceptor/spec-status.mjs, packages/work/src/commands/plan-steps.mjs, packages/work/src/commands/run-start.mjs, packages/work/src/plan-gate.mjs, test/work/plan/accept-plan-gate.test.mjs]
files: [packages/acd/assets/commands/start.md, packages/acd/assets/commands/generate-goal.md, packages/acd/assets/bundle.json, packages/acd/assets/manifest.json, packages/acd/assets/variants/codex/workflow.md, packages/work/src/acceptor/spec-evidence.mjs, packages/work/src/acceptor/spec-status.mjs, packages/work/src/commands/plan-steps.mjs, packages/work/src/commands/run-start.mjs, packages/core/test/application.test.mjs, packages/core/test/bundle.suite.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs, test/work/plan/accept-plan-gate.test.mjs, README.md, docs/acd.md, wiki/prompt-audit.md]
---
# 246 · One command completes a work item in the session you are in

## User story

As **an operator already in a coding session**,
I want **one command that takes a work item to accepted here, handing the work to subagents, and one
that prints the goal line to run it under**,
so that **I can finish a milestone in one conversation I can watch and steer, without starting a loop
or remembering a long `/goal` line.**

## Tasks

- [x] `tasks/00_an-item-is-completed-in-session.feature` — `/aof:start <ref>` coordinates refine, build, review and verify in the session it runs in, and `/aof:generate-goal <ref>` prints the goal line that runs it
- [x] `tasks/01_a-spec-milestone-is-accepted-on-hand-recorded-runs.feature` — a spec milestone's build, approval and verify runs count when they are recorded by hand

## Notes

Assimilated (`aof:assimilate-code`, 2026-12-22) from commits c221d21b and af32140a on
`feature/prompt-version-2`. The operator asked for `aof work start` as a command that coordinates in
session, and then, because the goal line was too much to remember, for a command that prints it.

A story and not a chore: it adds two commands, and acceptance now takes evidence it used to refuse.

Checked live with Claude Code on spec milestones in a throwaway repository: `/aof:start` took two to
accepted, and the line `/aof:generate-goal` printed, pasted into a fresh session, set the goal and
took a third to accepted. No loop was launched in any of them.

## Findings

No blocking finding. The structural review found the change consistent with 244's rule that the loop
only sequences verbs an operator can run, with one reader of a run's phase in the spec evidence.

- **F-01 (important, not blocking) — `/aof:start` alone may not say that no goal is set.** Claude Code
  offered no goal tool in any session tried. The command is told to print a `/goal` line then, and in
  every scripted run started without a goal it left the line out. `/aof:generate-goal` is the way
  round it. An ordinary interactive run of `/aof:start` has not been observed.
- **F-02 (important, not blocking) — the live runs cover Claude Code and spec delivery only.** Codex
  and OpenCode are checked as rendered text, and no acceptance-criteria milestone has been taken
  through `/aof:start`.
- **F-03 (minor) — the last wording fix has not been run live.** The third live run wrote a decision
  after its build run started, so its first acceptance was refused as stale. The command now says to
  settle decisions first.
- **F-04 (pre-existing, outside this story) — a mesh worker's native Codex drive crashes.**
  `driveNative` in `packages/work-loop/src/commands/drive.mjs` destructures a `reviewPlan` options
  argument that `packages/core/src/application/bindings/mesh/worker-execution.mjs` does not pass.
  Eight cases in `codex-ownership.suite.mjs` fail on it, with and without this change.
