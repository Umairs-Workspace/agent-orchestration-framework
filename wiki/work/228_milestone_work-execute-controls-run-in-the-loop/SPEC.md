---
type: milestone
number: 228
slug: work-execute-controls-run-in-the-loop
title: "The controls aof already built run inside the loop"
status: in-progress
owner: product-owner
created: 2026-12-08
updated: 2026-12-11
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/PRD-graph-engineering.md
---
# 228 · The controls aof already built run inside the loop

## Objective

Milestones 52 to 82 shipped a layer of controls around aof's loops, and all of them are done.
Almost none of it runs when the loop runs. Measured on 2026-12-08:

- `aof work ratchet <ref>` is the watcher that catches a build which got to green by shrinking its own
  contract. Nothing in the loop or in the phase prompts calls it.
- `aof work audit` checks that the gates still measure something. It is only run by hand.
- `aof work tune` reports 60 proposals and none that can commit. 57 of them are blocked by
  `no-target-to-change`.
- `aof work loop-record <ref>` credits every run to `loop:autonomous-cascade` alone. On every item,
  `build-to-green` and `review-fix-rereview` show as "declared, never ran". Items 218, 220, 221 and
  224 to 225 show 0% coverage.
- `aof work run-status 222` still shows a verify run as `running`, with its last heartbeat 29h50m
  ago, after 222 merged. `loop:run-resilience` should have closed it.

The family's name misleads as well. `aof work loops …` describes controls, not loops. It sits one
letter away from `aof work loop`, which runs work. Its `graph` verb uses "graph" for a governance
map, while `work-execute-front-door` uses graph for how work executes.

After this milestone:
- every control that applies to an ordinary loop run is on that run's path;
- a control that still earns nothing once wired is removed, not kept as decoration;
- the family is `aof work controls`.

An outsider can verify it in three ways:
- a build that deletes a scenario is caught by the ratchet before the gate;
- `aof work controls record` on a freshly looped item names the build and review loops it ran;
- `aof work tune` either commits a proposal or no longer exists.

## Scope

In scope:

- **The ratchet runs on every build, before the gate.** A shrunk contract is a finding through the
  existing fix cycle, or a halt. Refine decides which.
- **The audit runs at a milestone's close, in verify**, at the per-milestone cadence its record
  declares. Refine decides whether it reports or gates.
- **The build and review phases declare their own loop ids**, so the execution record counts them.
  This is the follow-up that 102/01 named and left out.
- **`@uat` acceptance is enforced in code.** Establish whether `aof work status <ref> done` refuses a
  story with unsigned `@uat` today. If that rule lives only in the verify prompt, move it into the
  status verb.
- **The stale run.** Find why the 222 verify run was never closed, and fix the cause in
  `run-resilience`/reclaim.
- **Tune and the acceptor (60 to 62) earn their place or go.** Give their proposals something they
  can change, or delete them. Decide on the evidence after wiring, not before.
- **Rename the family to `aof work controls`.** This is a hard rename with no aliases:

  | Today | New |
  |---|---|
  | `aof work loops show` | `aof work controls show` |
  | `aof work loops graph` | `aof work controls map` |
  | `aof work loops validate` + `groundedness` | `aof work controls check` |
  | `aof work loops document` | `aof work controls document` |
  | `aof work loop-record <ref>` | `aof work controls record <ref>` |

  The registry folder `.aof/loops/` and the derived `wiki/work/loops.md` are renamed to match.
  `aof work controls --help` works; today `aof work loops --help` is rejected as an unknown command.
  The family is also listed in `aof work`'s help, where it is absent today. `aof work update` moves
  the registry in every repository in the fleet.

Out of scope:

- New controls or new anchors. `aof work loops groundedness` lists 4 loops that only a model judges.
  Anchoring them is a later milestone.
- `aof:continue` → `aof:build` and deleting `aof:autonomous`. They belong to
  `work-execute-front-door`, where `build` becomes a step name and `aof work start` replaces
  autonomous.
- Plans, steps, and the `aof work start` door. That is `work-execute-front-door`.

## Stories

- [x] [00 · A build cannot reach review by shrinking its own contract](stories/00_story_the-build-cannot-shrink-its-contract/STORY.md)
- [x] [01 · Acceptance refuses unsigned @uat work and a red milestone audit](stories/01_story_acceptance-gates-run-in-code/STORY.md)
- [x] [02 · A parked run does not outlive its accepted item](stories/02_story_a-parked-run-does-not-outlive-its-item/STORY.md)
- [x] [03 · Each loop phase is credited to the loop it runs](stories/03_story_each-phase-is-credited-to-its-loop/STORY.md)
- [ ] [04 · Tune and the acceptor commit a proposal or are removed](stories/04_story_tune-earns-its-place-or-goes/STORY.md)
- [x] [05 · The control family is aof work controls](stories/05_story_the-family-is-aof-work-controls/STORY.md)

Each story owns one control and its ADR. Measured at refine, the ratchet as built resolves no base
for any recent story, so 00 captures its base when the build starts
([ADR-001](ARCHITECTURE.md#adr-001-capture-the-ratchets-base-when-the-build-starts-and-run-the-ratchet-on-the-move-to-review)).
The 222 run stays open because it is parked on a question no one answered after 222 was accepted, so
02 fixes reclaim
([ADR-003](ARCHITECTURE.md#adr-003-treat-a-parked-run-on-an-accepted-item-as-an-orphan-that-reclaim-must-reach)).
00 and 01 both change the status verb, so they build in separate waves. 05 renames everything the
others touch, so it lands last. See [RESEARCH.md](RESEARCH.md) for the measurements.


## Dependencies

None. `work-execute-front-door` depends on this milestone, so the plans it introduces inherit
controls that already run.
