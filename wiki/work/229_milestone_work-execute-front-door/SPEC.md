---
type: milestone
number: 229
slug: work-execute-front-door
title: "aof work start assesses the work and runs the plan it chose"
status: in-progress
owner: product-owner
created: 2026-12-08
updated: 2026-12-13
schema: 1
aofVersion: 0.1.0
depends: [228]
---
# 229 · aof work start assesses the work and runs the plan it chose

## Objective

Every item today runs the same hard-coded shape: refine → continue → verify. 222 added code review
between build and the gate. Extra steps depend on the operator remembering to ask:
- a security pass;
- a benchmark gate;
- a spike whose answer decides what gets built;
- a human approval before an irreversible step.

So they get skipped.

After this milestone, `aof work start <ref|range>` is the default way to do work. It assesses the
item, records a plan, and runs that plan on the existing loop runtime. Most plans are the ordinary
loop, and that is a valid, recorded outcome. `aof work loop` becomes the lower-level runtime that
runs a plan's steps for one item. Internally a plan is a graph, but nobody types "graph".

The work then has a lifecycle family: `aof work start`, `aof work stop` and `aof work resume`. These
replace today's switches on `aof work loop`. Commands that act on individual run records follow one
convention, `aof work run-*`.

The names change with it:
- `aof:continue` becomes `aof:build`, the name aof already uses for that step's door;
- `aof:autonomous` is deleted, because `aof work start` replaces it;
- today's `aof work resume` re-creates a run lineage, so it is a run-level command. It folds into
  `aof work run-retry`, which frees `resume` for the work.

An outsider can verify it:
- `aof work start <chore> --dry-run` answers "the default plan" without calling a model;
- for an item whose ADRs change authentication, the plan includes `security-review`, with its reason;
- `aof work status <ref> done` refuses that item until the security review has run, even when it was
  built with `aof work loop` directly.

## Background

The industry sources define graph engineering as the topology of the system: the nodes that do the
work, the edges that route it, the state that travels between them, and the loops running inside
it. They put it one level above loop engineering:
- https://www.puppygraph.com/learn/graph-engineering
- https://aishwaryasrinivasan.substack.com/p/graph-engineering-explained
- https://www.louisbouchard.ai/graph-engineering-explained/
- https://github.com/codejunkie99/graph-engineering

aof's loop already has most of that substance, through physical boundaries:
- sessions for each phase and subagents for each role;
- worktree lanes and mesh nodes for parallel work;
- a process-exit grade, and a code review on its own model and runtime.

What it lacks is a topology that can be authored and checked, and that varies with the work. The
sources agree on the limit: the shape of the work decides, parallelism helps only work that splits,
and most coding work stays sequential. So the default plan remains the ordinary loop.

## Scope

In scope:

- **`/aof:assess <ref|range>`**, on Claude and Codex. It writes the item's plan and the plan's
  diagram. It decides from mechanical signals first:
  - the item type: a spike gets a decision step;
  - tags;
  - the shape of `depends` across a range;
  - `aof graph impact` over the files the change touches.

  A model decides the rest, and every step it adds records its reason. A plain chore resolves to the
  default plan with no model call.
- **`aof work start <ref|range>`** is a CLI verb only. It runs the assessment when no plan exists,
  then runs the plan. `--dry-run` shows the plan and runs nothing, which is the convention
  `aof work loop` already uses. There is no slash command for it: the whole job is too large for one
  runtime command.
- **The lifecycle family replaces `aof work loop`'s switches.** There is one way to stop and one way
  to resume:

  | Verb | Replaces |
  |---|---|
  | `aof work stop [<ref>]` | `aof work loop --stop`: a graceful drain and halt |
  | `aof work resume [<ref>]` | `aof work loop --resume`, and today's `aof work resume` |

  `--reclaim` moves onto `aof work resume`. A resume picks up whatever was started, a plan or a
  single item. `aof work loop` keeps only what it needs to run one item's steps. Refine settles
  where `--hand-off` and `--hand-off-start` land.
- **Low-level run commands are `aof work run-*`.** `run-start`, `run-complete`, `run-status` and
  `run-retry` already follow it. Today's `aof work resume` joins them by folding into `run-retry`:
  - `aof work run-retry` with no ref does today's sweep, listing every retryable failed run and
    whether it is ready;
  - `aof work run-retry <ref>` re-creates that item's run lineage, as `aof work resume <ref>` does
    today.

  Its own source already calls the two "two faces, one authority". These callers move to the new
  names in the same change:
  - `continue.md` (becoming `build.md`) in v1 and v2, whose first step is a re-entry check;
  - `repair.md`, `manual.md`, `teach.md` and the Codex workflow;
  - the hand-off text in `questions.mjs` and the loop's `ask.mjs`.
- **The plan lives in the item's folder under `work.dir`.** Refine decides the file's name and
  format.
- **Closed vocabulary.** The steps inside an item are `refine`, `build`, `code-review`,
  `security-review`, `benchmark`, `approve` (a human gate) and `verify`. Across items, the plan
  connects an item's loop run, a decision, parallel branches with a join, and a joint gate.
- **Within an item, the plan modifies the loop.** `aof work loop` reads its step list from the plan,
  and an item with no plan gets the default list. On a simple milestone, `aof work loop` behaves
  exactly as before. Code review's flag and config become the first step expressed this way.
- **Across items, the plan connects loop runs.** For example:
  - a spike → a decision → a milestone, or no milestone;
  - independent milestones built in parallel;
  - one shared upstream step feeding several milestones;
  - a joint gate over the set.
- **Re-assessment after refine.** Refine's ADRs and the files a change touches can add steps, such
  as `security-review` once an authentication change appears.
- **Required steps are enforced at accept.** `aof work status <ref> done` refuses an item until each
  step its plan requires has run, whichever door built it. This follows the precedent set by 222's
  code review.
- **Models and runtimes stay where they are.** Config and `--model` remain the defaults, and a plan
  may override them for one step.
- **`aof work controls check` validates plans** with the controls' own rules:
  - every producing step has an independent verifier;
  - every irreversible step has an `approve` gate;
  - every step has a budget.
- **Delete `aof:loop-diagram`.** `/aof:assess` draws the plan's diagram, and the diagram covers
  ranges as well as single milestones.
- **`aof:continue` → `aof:build`.** This is a hard rename with no aliases, on Claude and Codex, in
  version 1 and version 2 assets. It covers:
  - the phase name the loop and `aof work drive` use;
  - `--model`/`--thinking` phase keys;
  - `work.agents.session.effort.continue` and every other config key that names the phase;
  - the docs.
- **Delete `aof:autonomous`** on every runtime, with every reference to it. Rename what it left
  behind: the `loop:autonomous-cascade` record and the `work.autonomous.*` config keys. Refine picks
  the new names.
- **Fleet adoption.** `aof work update` rewrites renamed config keys in each repository's
  `.aof/aof.config.json` and re-renders the commands, so no repository needs a manual step.
- **Run records are exempt from the renames.** They are history and keep the values they were
  written with: `phase: "continue"`, `loop:autonomous-cascade`. A small code-owned table maps old
  values to new, so resume, run lineage and the execution record still read old runs correctly.
  This table is not the rename ledger. `delete-the-rename-ledger` removes that ledger, and this
  milestone adds nothing to it.

Out of scope:

- An open step vocabulary, or arbitrary project commands as steps. Start closed.
- A general multi-agent orchestrator, or parallelising coding work that depends on itself.
- Replacing the loop runtime.
- Renaming `aof work status <ref> <status>`, the item-status setter behind the accept gate. A run's
  progress stays `aof work run-status`.
- `aof work prototype … --stop|--done|--abandon`, which has the same switch pattern. It is a later
  candidate for the same treatment.

## Stories

- [x] [00 · An item's plan is a checked record that a mechanical assessment writes](stories/00_story_the-plan-is-a-checked-record/STORY.md)
- [x] [01 · /aof:assess adds the steps that need judgement and draws the plan](stories/01_story_assess-adds-judgement-and-draws-the-plan/STORY.md)
- [x] [02 · The loop runs an item's steps from its plan](stories/02_story_the-loop-runs-the-plan/STORY.md)
- [x] [03 · Acceptance refuses an item until its required steps have run](stories/03_story_acceptance-requires-the-plans-steps/STORY.md)
- [ ] [04 · aof work start runs a plan, across items as well](stories/04_story_aof-work-start-runs-the-plan/STORY.md)
- [ ] [05 · One way to stop and one way to resume](stories/05_story_one-way-to-stop-and-resume/STORY.md)
- [ ] [06 · aof:continue is aof:build](stories/06_story_continue-is-build/STORY.md)
- [ ] [07 · aof:autonomous is gone](stories/07_story_autonomous-is-gone/STORY.md)
- [x] [08 · The loop runs a security review, a benchmark and an approval](stories/08_story_the-loop-runs-the-new-steps/STORY.md)

00 is the plan record ([ADR-001](ARCHITECTURE.md#adr-001-the-plan-is-a-json-record-at-executionplanjson-and-its-vocabulary-has-one-home-in-aofcontracts),
[ADR-002](ARCHITECTURE.md#adr-002-assessment-is-mechanical-first-and-a-model-only-adds-steps-each-with-its-reason),
[ADR-008](ARCHITECTURE.md#adr-008-aof-work-controls-check-validates-every-plan-with-three-control-rules)).
01 to 03 each read it, and they touch disjoint seams: the assess command and the diagram, the loop
engine, and the status verb. 08 adds the three new steps to the loop that 02 made read the plan. 04 composes 00 to 02 into the front door. 05 moves the loop's switches
under that door. 06 and 07 rename what all the others touch, so they land last, as 228's rename
did. The graph-derived coupling behind each cut is in `ARCHITECTURE.md`'s preamble and in each
story's `reads:`.

## Dependencies

- `work-execute-controls-run-in-the-loop`: plans inherit controls that already run on the loop, and
  `aof work controls check` validates them.
