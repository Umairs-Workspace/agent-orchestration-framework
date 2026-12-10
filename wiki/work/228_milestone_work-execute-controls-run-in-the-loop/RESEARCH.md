---
doc: research
---
# 228 · The controls aof already built run inside the loop — Research

Measured at refine on 2026-12-09, on `feature/prompt-version-2` at `78d0c04e`, on this MacBook
(node `node-6eb3`). Every finding names the command or file that produced it.

## R1 · The ratchet cannot find a base for any recent story

`aof work ratchet <ref> --json` on 227/00, 227/01, 222/00, 222/01, 222/02, 224/00 and 225/00 answers
`ratchet-base-unresolved` for all seven, with no leg computed.

The base is "the first first-parent commit at which the record reads `status: in-progress`"
(`resolveRatchetBase`, `packages/work/src/commands/ratchet.mjs:52`). No commit like that exists. The
committed history of `227/00`'s `STORY.md` goes `not-started` (`4aa43da0`, the refine commit) →
`in-review` (`265532d3`, the merge of `build/227-…`) → `done`. Two facts produce that history:

- **The loop never commits between phases.** `packages/work-loop/src` holds no commit step. Refine
  output and the build both sit in the working tree until a person commits.
- **A build branch is merged**, so first-parent history never sees the branch's `in-progress`
  commits, even when they exist.

Wiring the ratchet as it stands would therefore refuse every build. The base has to be captured when
the build starts, not looked for afterwards in git history.

## R2 · Nothing in the loop or the prompts calls the ratchet

`git grep ratchet` over `packages/work-loop/src`, `packages/work/src/commands/continue.mjs` and
`packages/acd/assets/commands` finds only a comment (`loop.mjs:2232`) and an unrelated `DEBT_BUDGET`
ratchet in `pay-debt.md`. Its only callers are the CLI binding
(`packages/core/src/application/bindings/commands/ratchet.mjs`) and tests. The watcher record
`build-to-green-watcher.md` declares `measurement: [command:work:ratchet]`, but no run path invokes it.

## R3 · Where a build starts, in code

- The `work:continue` door's `beforeBuild` list (`packages/work/src/commands/continue.mjs:283`) runs
  before an operator's `aof work continue`. It is **not** on the loop's path: the loop launches
  `/aof:continue` sessions, and the prompt does not call the door.
- Every build mints a run first. In the loop, the shell mints it with `brief.loop.phase: "continue"`.
  Interactively, `continue.md` step 2 says "mint its run — before any code". Both raise
  `run.started`, whose reactor (`packages/work/src/effects.mjs`) already moves the status.
  `run.started` is the one event both paths share.
- Refine also mints a run and raises `run.started`, so the event alone does not tell a build from a
  refine.

## R4 · The 222 run is parked on an unanswered question, and parked runs are never reclaimed

`aof work run-status 222 --json`: run `20261207T135637180Z-0005` is `running`. Its node is
`node-7297`, its phase is `verify`, and its heartbeat and `updatedAt` are both
`2026-12-07T13:59:31Z`. Its last ask (asked at `13:59:30`) asks whether to run 222's whole-tree
regression gate, and carries `answer: null`. 222 itself is `done`, and no later run exists on it. So
the item was accepted by a session that minted no run, and the parked question was never answered
through `aof work answer`.

Three rules combine to keep that run open forever:

1. `staleRunningRuns` skips any run whose last ask is open (`packages/execution/src/runs.mjs:1283`,
   131/ADR-003 §3: "a run waiting on a human is not an orphan"). The rule has no exception for an
   item that is already `done`.
2. Reclaim runs only on a mint. `work:run-start` scans the started item, plus foreign items whose
   owner's presence is stale (`packages/work/src/commands/run-start.mjs:114-200`). The loop and
   `aof work resume` scan their own scope. Nothing mints on a `done` item, so nothing scans 222.
3. On this node, `~/.aof/mesh/presence/` holds only `node-6eb3.json`. A foreign run whose node has no
   presence record has "UNKNOWN liveness … hands off" (`run-start.mjs:136`). The fleet sweep never
   touches `node-7297`'s runs here, whatever the item's status.

The run's records reached this checkout in a merged PR (`395e4c78`, #30). Run records travel in git,
but presence records do not.

## R5 · `@uat` acceptance is enforced only by the verify prompt

No source file under `packages/*/src` reads `## User sign-off`. In
`packages/work/src/commands/item-status.mjs`, the move to `done` checks the code review owed, the
regression-gate record and the document budget. It never checks a `@uat` scenario or its sign-off.
`verify.md` step 2 is the only place that says acceptance waits for the human. So
`aof work status <story> done` accepts a story whose `@uat` scenarios nobody signed.

Real sign-offs live in the milestone's `VERIFICATION.md`, under `## User sign-off`, one bullet per
task, for example in `171_milestone_excalidraw-phase-2/VERIFICATION.md`:
`- **171/05 task 03 — a live architect answers a reply in the thread: PASS** (operator, 2026-10-25, …)`.
The template (`.aof/templates/work/milestone/VERIFICATION.md:75`) describes the block in a comment
and pins no grammar for it.

## R6 · The audit is cheap when scoped and slow when not

- `aof work audit 227 --json` takes **3.0 s** and exits 0. It re-runs 227's fitness-register controls
  (the `evidence-re-run` lane) and reports one warning (`evidence-registration-unchecked`). The
  repository-wide `instrument-census` lane does not run when the audit is scoped (`"scoped": false`,
  "the suite population is a repository-wide instrument that no single work item owns").
- Unscoped, `aof work audit --json` was still running after **10 minutes**.
- Without `--strict`, an error-severity finding exits 0 (`audit.mjs` header, "THE EXIT RULE").
- The auditor record declares `cadence: event:per-milestone` (`.aof/loops/instrument-audit.md`).

## R7 · Tune's proposals, broken down

`aof work tune --json` (17 MB of output) gives this headline: "7 distinct obstacle(s) stand between
60 proposal(s) and a commit".

| obstacle | kind | proposals | permanent |
|---|---|---|---|
| `no-target-to-change` | lane | 57 | yes |
| `decision-site-consumer` ("give an admitted knob a resolved value that reaches a decision") | limb | 59 | — |
| `accepted-items-absent` | unknown | 60 | — |
| `target-absent-from-tuning-edge` | lane | 2 | no |
| `no-prompt-revision` | uncomputable-change | 2 | — |
| `patch-part-missing` | uncomputable-change | 1 | — |
| `no-step-proposed` | construction-refusal | 1 | — |

By class:

- 57 are `story-sizing` with `target: null`. Their lane ground is `no-target-to-change`, with
  `permanent: true`. They name nothing a commit could change.
- 1 is a `cap-adjustment` on `config:work.loop.reviewRounds` in the `tunable` lane. It is still
  blocked by `decision-site-consumer` and by `accepted-items-absent`.
- 2 are advisory, one targeting `rule:wiki/TESTING.md` and one targeting `control:FF-7106`.

The acceptor runs `report-only` and `commitRequiresExplicitRequest: true`. The arbiter
`speed-thoroughness-autonomy` declares three `parameter-tuning` knobs: `work.loop.reviewRounds`,
`work.loop.buildNoProgressRounds` and `work.autonomous.maxAttempts`. This repository's config sets
none of them (`presence: "absent"`).

*Corrected at Contract, 2026-12-10:* `work.autonomous.maxAttempts` IS set here, to 3
(`.aof/aof.config.json`); the two `work.loop` knobs are unset. Re-measured the same day, the
`work.loop.reviewRounds` proposal is already admitted. The acceptor refuses it at construction with
`no-step-proposed`, it carries `patch-part-missing`, and its metric
(`counters.mjs#roundsToAccept`) is unmeasurable. That is the evidence behind 228/04 Q1.

## R8 · The execution record credits only the shell's loop

- `declarationFor` stamps `id: SHELL_LOOP_ID` (`"loop:autonomous-cascade"`) on every run the loop
  shell mints, whatever the phase (`packages/work-loop/src/commands/loop.mjs:763-773`). 102/01 left
  the inner loops out on purpose: "Giving them their own ids would need their own loop run ids, and
  that is not this story."
- The projection groups runs by `loopRunId` and takes the id of the group's **first** declaration
  (`engagementOf`, `packages/work-graph/src/record.mjs`). If one loop run carried several ids, only
  the first would be credited.
- The phases the shell runs are `refine`, `continue`, `review` (222's independent code review) and
  `verify`, plus `repair`.

## R9 · The `loops` family as it stands

- `aof work loops --help` → `Unknown work command "loops".`. `aof work --help` lists no command from
  the family, and none of `ratchet`, `audit`, `tune` or `acceptor`.
- The routes are declared on each descriptor, for example `route: ["work", "loops", "show"]`.
  `createWorkGraphContribution` freezes the six ids `work:loops-show`, `work:loops-graph`,
  `work:loops-validate`, `work:loops-groundedness`, `work:loop-document` and `work:loop-record`
  (`packages/work-graph/src/commands.mjs`).
- The registry source is `packages/acd/assets/loops/` (17 records). It installs as `.aof/loops/`
  through `aof work update` (53/ADR-012). The derived document is `wiki/work/loops.md`.
- Records cite command ids as endpoints, for example `instrument-audit.md`'s
  `audits: [… command:work:loops-validate …]`.
- Outside the work tree, 190 tracked files spell one of the family's names, the registry path or
  `loops.md`. Most of them are tests, under `test/arch/loop/` and `test/loop/`. 16 golden baseline
  trees under `test/golden/baselines/` also carry `.aof/loops/`.

## Graph

`aof graph build .` (code-only, no backend): 24,215 nodes and 53,557 edges, `egress: none`, built
`2026-12-09T23:10:48Z`. It was not published because the tree was dirty. The coupling used for the
breakdown, from `aof graph impact`:

- `item-status.mjs` imports `lifecycle.mjs`, `records.mjs`, `regression-record.mjs` and
  `doctor/budget.mjs`. Its tests are `packages/work/test/status-gate.test.mjs` and
  `test/work/work-item-status-lifecycle.test.mjs`.
- `commands/ratchet.mjs` is used only by its binding and one test. The engine `ratchet.mjs` is pure
  (`test/arch/grade/acd-ratchet-pure-and-discharge-scoped.test.mjs`).
- `execution/src/runs.mjs` is used by the run-store binding and the execution and mesh tests.
  `run-start.mjs` is used by its binding, `packages/work/test/run-commands.test.mjs` and the
  work-loop phases suite.
- `work-graph/src/record.mjs` is used by the doctor binding, `loop-record.mjs`, and four suites under
  `test/loop` and `test/arch/loop`.
- `commands/tune.mjs` and `commands/acceptor.mjs` are each used only by their binding and their own
  suites.
