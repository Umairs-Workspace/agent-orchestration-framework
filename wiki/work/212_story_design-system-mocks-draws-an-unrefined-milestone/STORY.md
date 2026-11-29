---
type: story
number: 212
slug: design-system-mocks-draws-an-unrefined-milestone
title: "`/aof:design-system mocks <milestone>` draws an unrefined milestone's mocks on the design system, outside refine"
status: in-review
owner: product-owner
created: 2026-11-29
updated: 2026-11-29
schema: 1
aofVersion: 0.1.0
tags: [design-system, mocks]
reads:
  - packages/design-system/assets/fragments/design-system/refine.md
  - packages/design-system/assets/commands/design-system.md
  - packages/design-system/assets/bundle.json
  - packages/design-system/src/mocks.mjs
  - packages/design-system/src/commands.mjs
  - packages/core/src/work/bundle.mjs
  - packages/core/src/work/bundle-compose.mjs
  - packages/acd/assets/commands/refine.md
  - packages/core/src/application/bindings/command-core.mjs
  - test/arch/practices/acd-design-system-practice.test.mjs
  - test/arch/practices/acd-design-system-verbs-offline.test.mjs
  - test/arch/ui/acd-imported-mock-self-contained.test.mjs
  - test/golden/work-init.test.mjs
  - wiki/work/198_milestone_design-system/SPEC.md
  - wiki/work/198_milestone_design-system/ARCHITECTURE.md#ADR-002
  - wiki/work/198_milestone_design-system/ARCHITECTURE.md#ADR-003
  - wiki/work/198_milestone_design-system/ARCHITECTURE.md#ADR-005
  - wiki/work/198_milestone_design-system/ARCHITECTURE.md#ADR-006
files:
  - packages/design-system/src/commands.mjs
  - packages/design-system/src/mocks.mjs
  - packages/design-system/assets/bundle.json
  - packages/design-system/assets/commands/design-system.md
  - packages/design-system/assets/fragments/design-system/refine.md
  - packages/design-system/README.md
  - packages/design-system/test/index.mjs
  - packages/design-system/test/mocks.suite.mjs
  - packages/design-system/test/mocks-target.suite.mjs
  - packages/design-system/test/practice.suite.mjs
  - packages/acd/assets/manifest.json
  - packages/core/test/application.test.mjs
  - test/command/application-assembly.test.mjs
  - test/fixtures/application/command-inventory.json
  - test/arch/practices/acd-design-system-practice.test.mjs
  - test/arch/ui/acd-imported-mock-self-contained.test.mjs
  - test/golden/work-init.test.mjs
  - test/golden/baselines/work-init/default/project/.claude/commands/aof/design-system.md.golden
  - test/golden/baselines/work-init/all-practices/project/.claude/commands/aof/design-system.md.golden
  - test/golden/baselines/work-init/all-practices/project/.claude/commands/aof/refine.md.golden
  - .claude/commands/aof/design-system.md
  - .claude/commands/aof/refine.md
  - .codex/aof/workflows/workflow-contract.md
  - packages/design-system/src/contribution.mjs
  - .aof/aof.lock.json
  - wiki/work/212_story_design-system-mocks-draws-an-unrefined-milestone/VERIFICATION.md
---
# 212 · `/aof:design-system mocks <milestone>` draws an unrefined milestone's mocks on the design system, outside refine

## User story

As the operator of a project with a design system configured (`work.ui.designSystem`),
I want `/aof:design-system mocks <milestone>` to draw a not-yet-refined milestone's mocks on the
project's canvas, ask me to approve them, and commit them under its `mocks/`,
so that I can see and settle what a milestone looks like before committing to refining it, and
refine then starts from mocks I have already approved instead of drawing them for the first time.

## Tasks

- [x] [00 · `mocks target` says whether a milestone can be drawn](tasks/00_mocks-target-says-whether-a-milestone-can-be-drawn.feature)
- [x] [01 · An approved import carries its design-system gaps](tasks/01_an-approved-import-carries-its-design-system-gaps.feature)
- [x] [02 · One drawing body serves refine and the mocks subcommand](tasks/02_one-drawing-body-serves-refine-and-the-mocks-subcommand.feature)
- [x] [03 · The mocks subcommand settles the screens and lands only on Approve](tasks/03_the-mocks-subcommand-settles-the-screens-and-lands-only-on-approve.feature)
- [x] [04 · Refine starts from the mocks already approved](tasks/04_refine-starts-from-the-mocks-already-approved.feature)
- [ ] [05 · A real milestone is drawn ahead of refine, and refine picks it up](tasks/05_a-real-milestone-is-drawn-ahead-of-refine-and-refine-picks-it-up.feature)

## Notes

Decisions settled with the operator (2026-11-29, in conversation after 198 was accepted):

- **The entry point is a subcommand of the existing command:** `/aof:design-system mocks <milestone>`,
  not a new `/aof:design` command. It matches the CLI's `aof design-system mocks import|capture`.
  The command's objective currently says it "never draws on" the canvas, so that line is amended.
- **Only a milestone that has not been refined.** The subcommand refuses an in-progress, done or
  archived milestone. Redrawing a refined milestone's mocks is refine's job, and doing it on an
  accepted one would silently move its conformance baseline. Refine pins down what "not refined"
  means mechanically, for example `status: not-started` with an empty `## Stories`.
- **It never writes `DESIGN.md`.** That belongs to the refining agent. The surfaces, states and
  breakpoints to draw are read from the milestone's `SPEC.md` at draw time and held only for the
  session. Naming the captured frames in `DESIGN.md` as each surface's source of truth is left to
  refine.
- **One body, two callers.** Refine's mock step (steps 1–6 of the `decide.designer` fragment in
  `refine.md`) is lifted into one shared body that both refine and the subcommand include, so the
  two cannot drift apart.

What it inherits from that step, and how it differs:

- Resolve the system, find or create the milestone's `m<NN>` page through `aof design-system canvas
  pages`, draw, ask **Approve / Revise / Later**, and on Approve run `mocks import` then `mocks capture`.
- **Later** writes nothing. The page stays on the canvas, and refine starts from the boards already
  on it (step 3).
- **A number is required.** Canvas pages are `m<NN>` and `mocks import` takes `--item <NN>`, so an
  unnumbered backlog milestone is refused, pointing to `aof work promote`.
- With no `work.ui.designSystem`, it stops and names `/aof:design-system extract`, as refine does.
- Interactive only at first. A driven loop's approval question stays refine's.
- Claude only, like the rest of the command (only Claude holds the Artifact tool).

The refine change this story also needs: when refine finds an import already in `mocks/` and has
nothing to draw (step 3), it must still name the imported frames in `DESIGN.md`. Today that naming
happens only on the Approve path (step 5).

## Refine decisions

Technical defaults taken at refine (2026-11-29), each `defaulted` in `EXAMPLES.md`:

- **"Not refined" is checked by a verb, not by eye** (198/ADR-003: the CLI owns everything
  deterministic). `aof design-system mocks target <milestone> --json` answers the milestone's ref,
  page and `mocks/` state, or refuses. A milestone is unrefined when its status is `not-started`
  **and** no story names it as its parent; both are required, because `aof:add-story` can put a
  story under a milestone that is still `not-started` (Q4).
- **`mocks` mints no run.** A run's start moves `not-started` to `in-progress`, which would make
  drawing the mocks refine the milestone. The interactive approval reference is
  `session <sessionId> <ISO instant>`, which needs no run (Q5).
- **The practice being off is the stop.** The shared drawing steps are a practice fragment, so they
  render into the command only while `work.ui.designSystem.enabled` is the boolean `true`. An absent
  block and a block that is not on stop alike, naming `/aof:design-system extract` (Q6).
- **One body, two callers, through the fragment loader's `section` field.** The steps both callers
  run (resolve, page, draw, ask, import and capture) are one section of
  `fragments/design-system/refine.md`. Refine's `decide.designer` slot and a new
  `mocks.draw` slot in `commands/design-system.md` are each filled by a fragment member naming that
  one section. What only refine does (the `DESIGN.md` naming, the Later record, the gaps section) is
  refine's own section, beside it in the same slot.
