---
doc: architecture
---
# 229 · aof work start assesses the work and runs the plan it chose — Architecture Decisions

Recalls informing these decisions: the architect's recall `324e2961-7477-48eb-af40-e5c22196eb6b`
(area architecture), and the product owner's recall `211d99af-bcaa-4a0b-b2af-fa1a3113a8f0`
(the item's title). Two of their results shape what follows:
- 222/00 R2, a near-miss: "a resume rule landed outside the owner of execution choices". It is
  honoured in ADR-003 §4. A plan's per-step model override resolves in
  `packages/execution/src/runtime-selection.mjs`, the one owner of execution choices (FF-15402),
  and in no second resolver in the loop.
- 127 R6: "nothing runs the plan-restatement ban at refine". It is honoured at this refine's
  close: every story `PLAN.md` written here goes through `aof work doctor` before hand-back.

The graph was built fresh for this refine at 2026-12-11T20:08:17.894Z: 23,945 nodes and 52,898
edges, with no egress. The coupling cited below comes from `aof graph impact`. Three god-files sit
under this milestone:
- `packages/work-loop/src/engine.mjs`: 2,057 lines, imported by 70 modules and suites;
- `packages/work-loop/src/commands/loop.mjs`: 2,376 lines;
- `packages/work/src/commands/item-status.mjs`: 904 lines, with six accept gates already.
Each new concept below therefore gets its own module, and each god-file gains only a call to it.

## ADR-001: The plan is a JSON record at `execution/plan.json`, and its vocabulary has one home in `@aof/contracts`

**Status:** Accepted
**Date:** 2026-12-11

**Context.** The SPEC leaves the plan's file name and format to refine. Four facts constrain them:
- `PLAN.md` is already a story's build brief (`work.plan.enabled`), so that name is taken.
- `execution/` is where `aof:loop-diagram` writes its committed wave plan (`loop-plan.json`,
  `loop.html`, `loop.png`; see `archive/135_…/execution/`), and that command is deleted here.
- Two packages read the plan, and neither depends on the other: the loop (`@aof/work-loop`) and
  the accept gate (`@aof/work`). Both depend on `@aof/contracts`.
- The plan is written by a machine (`aof work assess`) and read by three machines: the loop, the
  status verb and `aof work controls check`.

**Decision.**

1. **One item, one file.** An item's plan is `<item folder>/execution/plan.json`, committed with
   the item. The plan's diagram is drawn beside it (ADR-002 §5). A range's plan is
   `<work.dir>/execution/<first>-<last>/plan.json`, with its own diagram (ADR-005). A range is not an
   item, so it has no item folder. Each member's own plan names the range plan it belongs to.
2. **The format.** The plan is JSON, `schema: 1`, with keys in this order:
   - `item` and `type`;
   - `assessed`: `{ at, stage, judgement, adrs, security }`, where `stage` is `intake` or `refined`,
     and `judgement` is ADR-002 §1's pending-judgement marker: `pending` until a model's judgement is
     added, `done` once it is, or `not-needed` for a type that resolves from signals alone. `adrs`
     (the milestone's ADR ids) and `security` (whether its `SECURITY.md` is there) are the decisions
     it was assessed against, which ADR-002 §6 compares (amended at 229/00's review close and at
     229/01's build: the marker and the decisions needed a home in the format, and `assessed` is
     where the plan describes itself);
   - `range`: the range plan's path, or `null`;
   - `steps`.

   Each step is `{ step, required, source, reason, budget }`, plus optional `model`, `effort`,
   `runtime`, `irreversible` and, for `approve` only, `before`.
   - `source` is `default`, `signal` or `model`.
   - `reason` is required for every step whose `source` is not `default`.
   - `budget` is `{ attempts }`, the per-step drive ceiling.
3. **The closed vocabulary**, in its canonical order: `refine`, `build`, `code-review`,
   `security-review`, `benchmark`, `approve`, `verify`. A plan lists a subset of these, and its order
   is always this one. The one exception is `approve`, which sits immediately before the step its
   `before` names, or before `verify` when `before` is absent. Any other step name is refused.
4. **The scope each step runs at** is fixed by the vocabulary, not by the plan:

   | step | runs on |
   |---|---|
   | `refine` | the item |
   | `build` | each story; on a story, spike or chore, the item itself |
   | `code-review` | each story |
   | `security-review` | each story |
   | `benchmark` | the item, after every story is reviewed |
   | `approve` | the item |
   | `verify` | each story, then the item, as today |

5. **The default plan** for a type is exactly the sequence `aof work loop` runs today, plus the two
   types it halts on today:

   | type | default steps |
   |---|---|
   | milestone, story | `refine`, `build`, `code-review` (only when `work.agents.codeReview` is set), `verify` |
   | spike, chore | `build`, `verify` |
   | uat | `verify` |

   An item with no `plan.json` runs its default plan. That is the "no plan" path, and it is
   byte-identical to today's loop for a milestone and a story.
6. **One home.** The vocabulary, the canonical order, the step scopes, the default plan, `validatePlan`
   and `requiredSteps` live in `packages/contracts/src/work-plan.mjs`. Reading and writing the file is
   a core binding. No other module spells the step list (FF-22901).

**Alternatives considered.**
- *Markdown with frontmatter.* Rejected: nothing a person writes goes in the plan, and three machine
  readers would each need a parser for prose they then ignore.
- *A section of `STATE.md` or the run record.* Rejected: STATE has a human writer, and the run
  record is history. The plan has to be read at accept, long after any run has closed.
- *The plan in `@aof/work`, imported by the loop.* Rejected: it would make the loop depend on
  `@aof/work`, a dependency it does not have today.

**Consequences.** `execution/` becomes a committed folder of every item that is started. Today's
`loop-plan.json` files stay as history. A hand-edited `plan.json` is legal and is judged by the
same validator (ADR-008).

**Invariant.** The step vocabulary, its order and the default plan have one home (FF-22901).

## ADR-002: Assessment is mechanical first, and a model only adds steps, each with its reason

**Status:** Accepted
**Date:** 2026-12-11

**Context.** The SPEC orders the signals: type, tags, the shape of `depends` across a range, and
`aof graph impact` over the touched files. A model decides the rest. A plain chore resolves with no
model call, and `aof work start <chore> --dry-run` must answer without one.

**Decision.**

1. **`aof work assess <ref|range> [--dry-run] [--json]`** is the mechanical half. It is CLI-only and
   calls no model. It computes the default plan, then applies the signal table below, and answers
   `judgement: needed | not-needed`. Without `--dry-run`, it writes the plan. With
   `judgement: needed`, it writes the plan as `assessed.stage` with a `pending-judgement` marker,
   which `aof work start` (ADR-005) resolves by running `/aof:assess` before the plan runs.
2. **The signal table.** Each row adds a step with `source: signal` and a reason that names the
   signal:

   | signal | adds |
   |---|---|
   | the item's milestone holds `SECURITY.md` | `security-review` |
   | a task scenario tagged `@security` | `security-review` |
   | a task scenario tagged `@benchmark` | `benchmark` |
   | `work.agents.codeReview` is set | `code-review` (this is how ADR-003 §3 expresses 222) |

   Across a range, `depends` and graph impact add edges, not steps (ADR-005).
3. **Judgement is needed for a milestone or a story, and for no other type.** A milestone or story
   carries decisions (a SPEC, ADRs, scenarios) that a model has to read. A chore, a spike and a
   `uat` session resolve from signals alone. That is "a plain chore with no model call".
4. **`/aof:assess <ref|range>`** is the judgement half, on Claude and on Codex. It runs
   `aof work assess --json`, then reads the SPEC, the ADRs and the touched files. It may add
   `security-review`, `benchmark` or `approve`, or mark a step `irreversible`, or give a step a
   `model`/`effort`/`runtime`. It hands the additions back as a file:
   `aof work assess <ref> --add <file>`. The writer refuses any added step that has no reason, and any
   step outside the vocabulary. (Amended at 229/01's review close: the file is `{ add, change }`. An
   `add` is a new step and needs its reason. A `change` only widens a step the plan already holds:
   `irreversible`, whose reason is carried by the `approve` that must name it, or a session choice,
   `model`/`effort`/`runtime`. It never alters the step's own `source` or `reason`.) It also refuses an addition that would remove or weaken a signal or
   default step, because a model only adds. Every addition is stored with `source: model`.
5. **The diagram.** `/aof:assess` then runs `aof diagram plan <ref|range> plan` and
   `aof diagram export <ref|range> plan`, as `aof:loop-diagram` does today. They draw the plan,
   including a range's topology, at `execution/plan.html` and `execution/plan.png`.
   `aof:loop-diagram` and its `loop` subject are deleted. The wave plan it drew is part of the
   range and item diagram: each build wave is drawn inside the item node.
6. **Re-assessment after refine.** `aof:refine`'s close runs `aof work assess <ref>` again, with
   `stage: refined`. That run picks up the `SECURITY.md`, the tags and the touched files that refine
   produced. It never drops a step already in the plan. It adds what the new signals name, and re-runs
   judgement only when a new ADR or a new `SECURITY.md` appeared since the last assessment.

**Alternatives considered.**
- *A model assesses everything.* Rejected: the SPEC demands a model-free chore path, and a signal
  needs no model.
- *Let the model remove default steps.* Rejected: the accept gate (ADR-004) would then accept less
  than today's loop does.

**Invariant.** A plan is written only through the assess writer, which runs `validatePlan`
(FF-22902).

## ADR-003: The loop reads its step list from the plan; code review becomes the first step expressed this way

**Status:** Accepted
**Date:** 2026-12-11

**Context.** `decideLoopPhase` (`engine.mjs:1423`) hard-codes the order. Code review is inserted
in `settleStoryCycle` (`cycle.mjs:1478`) from `codeReviewOn`, which `resolveCodeReview`
(`runtime-selection.mjs:135`) derives from settings and flags. Chores and spikes halt as
`unmapped-item-type`.

**Decision.**

1. **One resolver, `planSteps(item, plan, run flags)`**, in a new `packages/work-loop/src/plan-steps.mjs`.
   It answers the ordered step list for one item. `decideLoopPhase` and `settleStoryCycle` ask it
   for the next step instead of naming phases. A missing plan gives the default plan. On a milestone
   or a story, every existing loop suite stays green unchanged.
2. **The new steps, and what each one runs:**
   - `security-review` is a drive phase. It runs the installed review procedure in a fresh session,
     as code review does (222/ADR-002), with only the security lens (`.aof/guides/security.md`). Its
     validated verdict is recorded on its run with `lens: "security"`. A Blocker goes back to
     `build` through the existing `decideReviewGate`, within the shared review bound (FF-22202).
   - `benchmark` runs what the story contract settles (229/08 Q1). Its verdict is recorded on its own
     run.
   - `approve` is a loop ask (the existing ask, `ask.mjs`). It parks the run, posts
     `Approve <step> for <ref>?` with the plan's reason, and resumes on the answer. A refusal halts
     the item as `approval-refused`. Under `--autonomous`, an `approve` is never settled by a model:
     it is a human gate.
   - `build` and `verify` on a chore or a spike drive the build and verify phases on the item
     itself. That replaces the `unmapped-item-type` halt for those two types.
3. **Code review is a plan step.** `code-review` in the plan is code review on. The existing
   settings and flags keep their meaning by acting on the step:
   - `work.agents.codeReview` adds the step as a signal (ADR-002 §2);
   - `--model code-review=…` adds it for this run;
   - `--no-code-review` removes it for this run, and the accept gate still owes it when the plan
     requires it (ADR-004).

   The declaration's `codeReview` key stays, for resume (222/D1).
4. **Per-step overrides.** A step's `model`, `effort` and `runtime` resolve through
   `runtime-selection.mjs`, the owner of execution choices, as phase choices. The precedence is the
   plan step, then `--model`/`--thinking`, then config. The SPEC says "a plan may override them for
   one step". Recorded on the declaration, they resume with it.
5. **Budget.** A step's `budget.attempts` is its per-(ref, step) drive ceiling. When absent, the
   ceiling is the resolved `work.loop.maxAttempts` (ADR-007).

**Amendment for 406 on 2026-12-18 to §4 and §5.** Time within an attempt is governed by
69/ADR-002. A heartbeat or provider wait keeps the current drive open within its hard
ceiling. Neither starts another attempt. The parent allows that ceiling plus startup grace
for each drive when sizing a member's fuse. An explicit loop cap leaves declared step
budgets and the decision review's own attempts intact. Resume preserves the lineage.
If parallel dispatch encounters a required decision review, it drains active lanes and
returns the owner to the primary loop. The same review boundary can then admit the
build, send findings to refine or report a resumable halt.

**Alternatives considered.**
- *Grow `decideLoopPhase` with each new step.* Rejected on codebase health: `engine.mjs` is the
  graph's widest god-node in this area, with 70 dependents.
- *Run `security-review` as a `code-review` with a flag.* Rejected: the accept gate must tell the
  two apart, and a plan can require one without the other.

**Invariant.** The loop's next step comes from `planSteps`, and no loop module holds its own phase
sequence (FF-22903).

## ADR-004: Acceptance refuses an item until each step its plan requires has a passing record

**Status:** Accepted
**Date:** 2026-12-11

**Context.** 222/ADR-004 put a required code review in the status verb, so a hand-run move meets
it. 228/ADR-002 did the same for `@uat` and the audit. This milestone's SPEC asks for the same thing
for every required plan step, "whichever door built it".

**Decision.**

1. **A new gate, in a module of its own**, `packages/work/src/plan-gate.mjs`. `item-status.mjs`
   calls it on a move to `done`, after the existing gates and before the write.
2. **What it reads.** It reads `requiredSteps(plan)` for the item, or the default plan when there is
   no plan. For each required step, it reads the item's run records (`readRuns`) for that step's
   evidence:
   - a `security-review` run with a clean verdict for the story's current change;
   - a `benchmark` run that passed;
   - an `approve` run answered "approve".

   Steps that already have a gate keep it and are not checked twice. `code-review` stays with 222's
   gate, and `plan.json` becomes a third source of "owed" beside settings and the loop run. `verify`
   is the move itself, and `build` and `refine` are what any move to `done` already implies.
3. **Refusal.** A missing step refuses as `plan-step-missing`. The refusal names the step, the
   plan's reason for it, and the remedy: `aof work start <ref>` runs it.
   - A story checks its per-story steps.
   - A milestone checks its item steps (`benchmark`, `approve`). It does not re-check the story
     steps, because each story already had to be `done`.
4. **Operator skip.** `--skip-step <step> --skip-reason "<why>"` on the status verb accepts the item
   and writes the reason into its record, under `## Plan steps skipped`, as `--skip-code-review` does. A skip with no reason refuses.
   `aof work loop` and `aof work start` never pass it, and an `approve` cannot be skipped at all:
   its record is the human's.
5. **Range members.** A member of a range plan that has a joint gate (ADR-005) is not accepted
   until the gate has passed, as settled in 229/04.

**Invariant.** Every move to `done` reaches the plan gate. The gate has one home, and it is not
`item-status.mjs` (FF-22904).

## ADR-005: `aof work start` assesses and runs; a range plan connects item runs through four node kinds

**Status:** Accepted
**Date:** 2026-12-11

**Context.** `aof work loop` already accepts an `NN-MM` scope and runs one loop over it. Story waves
run in worktree lanes (`wave.mjs`), and a child loop can be driven (`child-drive.mjs`). The SPEC
asks for four cross-item shapes: a spike, then a decision, then a milestone or none; parallel
branches with a join; one shared upstream feeding several items; and a joint gate over the set.

**Decision.**

1. **`aof work start <ref|range> [--dry-run] [--hand-off] [--supervised]`** takes the same run flags
   as `aof work loop` (`--level`, `--model`, `--thinking`, `--autonomous`, `--refine`,
   `--no-repair`, `--no-code-review`, `--quiet`, `--json`). Their defaults are unchanged.
   - It runs `aof work assess` when there is no plan.
   - When judgement is needed, it drives an `assess` phase: a fresh session running
     `/aof:assess`.
   - It then runs the plan.
   - With `--dry-run`, it runs the mechanical assessment without writing and prints the plan. A
     needed judgement is reported as pending, not run, so the dry run never calls a model.
   - `--hand-off` replaces `aof work loop --hand-off-start`.
2. **A single item** runs as `aof work loop <ref>` does, reading the plan (ADR-003).
3. **A range plan** holds nodes `{ id, kind, ref?, after: [ids], reason }` of four kinds:
   - `item`: one member's loop run, following that member's own plan.
   - `decision`: after a spike, it gates the members that depend on the spike. A `go` runs them. A
     `no-go` leaves them unstarted with the reason recorded, and moves no status. Who decides is
     settled in 229/04.
   - `join`: waits for every node in `after`.
   - `gate`: a joint gate over named members. What it is is settled in 229/04.

   **The edges.** `depends` inside the range draws the edges. Two members that `depends` leaves
   independent are parallel branches, unless `aof graph impact` over their declared `files:` shows
   coupling. Coupled members get a sequential edge whose reason names the coupled files. A member
   with no stories yet has no declared files, so its coupling is unknown, and unknown is drawn
   sequential, never parallel.
4. **Execution.** Ready parallel nodes run as child loops, each in its own worktree lane from the
   existing dispatch, and never more at once than the bound `aof work dispatch --list` reports. Each
   item's loop is an ordinary loop run with its own declaration. The range has one declaration of
   its own, which `aof work resume` picks up (ADR-006).

   *Amendment, 229 verify (2026-12-13, F-01 and F-02).* A member's loop is spawned through the
   family's one bounded seam, so it is given a fuse sized from its own plan
   (`memberLoopFuseMs` in `commands/start.mjs`): each drive step's attempts at a drive's bound plus
   an ask's wait, once per story for a story step and for refine, a review step twice for its fix,
   doubled when repair is on, and an approval's ask wait. Work the fuse cannot size (no valid plan,
   or a milestone with no stories yet) is bounded only by the timer's ceiling. A member whose loop
   ends any way but a clean exit is not committed or merged home; its lane is kept for a resume,
   which reads the lane's runs to choose `aof work resume` over a fresh loop. The member's loop
   hands its final act, remedy included, back through the file `AOF_LOOP_RESULT_FILE` names
   (`child-drive.mjs`), so a member's own halt reaches the range's answer and its line. The
   judgement child is bounded as one drive.

**Alternatives considered.**
- *A general DAG engine.* Rejected by the SPEC's out-of-scope list. Four node kinds and the
  existing lanes cover the four shapes it names.
- *Infer parallelism from `depends` alone.* Rejected: the PRD's limit is that "parallelism helps
  only work that splits", and graph impact is the one measure of a split that aof has.

### Diagram

A picture helps here because the range plan's moving parts (the four node kinds, the edge sources,
and the lanes) are easier to check drawn than read. The view is a component-and-flow view of
`aof work start` over a range. Components: `aof work start`, `aof work assess`, `/aof:assess`
(conditional), the range plan, the item loops (`aof work loop`, which reads each item's plan), the
dispatch bound with its worktree lanes, and the status verb's plan gate. Flows: start → assess →
(judgement?) → the range plan; the range plan → ready nodes → child loops in lanes; a decision node
after a spike; a join, then the joint gate; each member's accept → the plan gate.

## ADR-006: Work has one lifecycle family: `start`, `stop` and `resume`; the loop keeps only what runs one item

**Status:** Accepted
**Date:** 2026-12-11

**Context.** The loop's switches are dispatched at `loop.mjs:2260-2264`: `--stop` →
`stopLoopCommand`, `--hand-off` → `handOffLoopCommand`, `--hand-off-start` →
`handOffStartCommand`. `--resume` and `--reclaim` are handled in `resolveInvocation`
(`loop.mjs:514-595`). The supervisor builds its relaunch argv with `argvFor`
(`argv.mjs:53`), called from `mesh/src/declarations.mjs:194,206`.

**Decision.**

1. **`aof work stop [<ref>]`** is `stopLoop`: the first request drains, a second cancels the
   session in flight. With no ref, it stops the one running start on this node, and names the
   candidates when there are several.
2. **`aof work resume [<ref>] [--reclaim] [--hand-off]`** is today's `--resume` path:
   - it clears the stop request, settles the stranded runs and resumes the last declaration;
   - `--reclaim` keeps its meaning;
   - `--hand-off` is today's `--hand-off`.

   It resumes whatever was started: a range declaration or a single item's. With no ref, it resumes
   the one resumable start on this node, and lists them when there are several.
3. **`aof work loop`** loses `--stop`, `--resume`, `--reclaim`, `--hand-off` and
   `--hand-off-start`. Each is refused with the CLI's unknown-flag answer, and no alias is kept.
4. **The supervisor's relaunch** argv becomes `aof work resume <scope>` and `aof work start <scope>`.
   The resume and start requests on disk keep their shape.
5. **The code moves; the logic does not.** `stop.mjs`, `stop-request.mjs` and the resume path are
   reused. The new verbs are work-loop descriptors beside `work:loop` in `commands.mjs`.

**Amended at build, 2026-12-12 (229/05 review).** Two consequences §4 and §5 did not name:
- *The desktop supervisor's gate.* `apps/desktop/crates/core` admitted a declaration row only when its argv opened
  `work loop` (126/ADR-006 contract-beat §5), so §4's relaunch rows would never have launched, and a running supervised
  loop's row would have been dropped and stopped with `work loop <scope> --stop`, now an unknown flag. The gate now
  admits exactly `work loop`, `work resume` and `work start` (`DECLARATION_ARGV_PREFIXES`, read through
  `admitted_declaration_argv`), still narrower than any mesh verb, and a supervised stop spawns `aof work stop <scope>`.
- *A range's stop.* A range has no loop declaration of its own to stop, so `aof work stop <range>` stops each member
  loop live on this node and marks the range's record (`execution/<range>/record.json`, written only by its runner);
  the runner reads the mark before every batch and every decision or gate, so the members in flight end and nothing
  new starts. `aof work resume <range>` clears it, a fresh `aof work start <range>` clears a stale one and says so, and
  a stop on a range that never started writes nothing.

**Invariant.** No `work:loop` descriptor declares a lifecycle switch (FF-22905).

## ADR-007: `aof:continue` is `aof:build`, `aof:autonomous` is gone, and old run records read through one translation table

**Status:** Accepted
**Date:** 2026-12-11

**Context.** These counts were measured at refine. `aof:continue` appears in 18 asset files, 59
test files and 30 golden files. `aof:autonomous` appears in 3 asset files and 12 test/golden files,
and `aof:loop-diagram` in 7 test and golden files. 80 golden files mention one of the three names.
The phase word `continue` is a closed-set member in six homes:
- `SESSION_PHASES` (`execution/src/session-model.mjs:129`) and its copies (`contracts/src/loop-bounds.mjs:558`,
  `work/src/phase-brief.mjs:67`);
- the drive's `PHASES` (`drive.mjs:90`);
- `ASSIGNMENT_PHASES` (`mesh/src/assignment-directive.mjs:42`);
- `STARTING_PHASES` (`work/src/commands/continue.mjs:169`).

The only `work.autonomous` key in use is `maxAttempts`, at about eight read sites. Three maps
already translate `continue` to the word "build" for display (`episodic-indexing.mjs:27`,
`ask.mjs:85`, `park-resume.mjs:225`). `aof work update` has one config-key migration,
`migrateMemoryConfig` (`core/src/work/update.mjs:313`).

**Decision.**

1. **`continue` becomes `build` as a name, everywhere:**
   - the command `aof:build` on Claude, OpenCode and Codex, in v1 and v2 assets, with the guide
     `build-milestone.md`;
   - the CLI door `aof work build` (`work:build`);
   - the phase in every closed set, `aof work drive build`, and `--model build=…`/`--thinking build=…`;
   - the config keys `work.agents.session.{models,effort}.build`, `work.loop.agents.build.mode` and
     `work.loop.runtimes.build`;
   - the phase-to-loop table row `build: loop:build-to-green`;
   - the mesh assignment phase;
   - the board's action label;
   - the docs.

   `continue` is refused wherever it was accepted. There are no aliases.
2. **`aof:autonomous` is deleted** on every runtime, with its Codex section and its rendered copies.
   The names it left behind are renamed:
   - the registry loop `loop:autonomous-cascade` → `loop:plan-cascade`, and its watcher likewise
     (the files under `packages/acd/assets/controls/`);
   - `SHELL_LOOP_ID` follows;
   - the mesh assignment phase `autonomous` → `start`, whose loop launch is unchanged;
   - `work.autonomous.maxAttempts` → `work.loop.maxAttempts`, because FF-6901 makes `work.loop.*`
     the loop's one home (`loop-bounds.mjs:154`).

   The `--autonomous` flag on `aof work loop`, `aof work start`, `aof:refine` and `aof:build` is not
   the command. It keeps its name.
3. **Old run records stay as written.** One table in `packages/contracts/src/legacy-run-values.mjs`
   maps the values they were written with to today's: phase `continue` → `build`, loop id
   `loop:autonomous-cascade` → `loop:plan-cascade`, and assignment phase `autonomous` → `start`.
   Every seam that reads a run record or an assignment applies it on read:
   - `recoverableDeclaration`, `resolveLoopResume`, the execution record, `observe` and run lineage;
   - `brief.loop.phase` readers;
   - the assignment reader.

   It is not the rename ledger and adds nothing to it. The three display maps are replaced by it.
4. **Fleet adoption.** `aof work update` rewrites renamed config keys in `.aof/aof.config.json`
   through a `LEGACY_CONFIG_KEYS` table. The table sits beside `migrateMemoryConfig` and uses the
   same dry-run/apply shape. When both spellings are present, the new key's value wins, and the old
   key is removed and named. The update also re-renders the commands and removes the generated
   `continue`, `autonomous` and `loop-diagram` files under the lock's stale-file rule. A
   hand-edited copy stays and is named (228/ADR-006 §4).
5. **Delivered history keeps its spellings**, as 228/ADR-006 §3 holds: run records, delivered
   `.feature` files, and archived and done items' documents.

**Invariant.** The bundle ships no `continue`, `autonomous` or `loop-diagram` command. Old run values
are translated in one table, and no source outside it compares a run's phase with `"continue"`
(FF-22906, FF-22907).

## ADR-008: `aof work controls check` validates every plan with three control rules

**Status:** Accepted
**Date:** 2026-12-11

**Context.** `controls check` validates the registry (`work-graph/src/checks.mjs`). The nearest
existing rule, `loop-unpaired-optimizer` (`checks.mjs:475`), pairs an optimizer with an independent
monitor. Nothing today checks irreversibility or budgets.

**Decision.**

1. **`controls check` also reads every `execution/plan.json`** under `work.dir`, including range
   plans, and runs `validatePlan` from `@aof/contracts` over each one. The checks are the
   vocabulary, the order and the reasons (ADR-001), plus three rules:
   - `plan-producer-unverified`: a producing step (`refine`, `build`) with no later independent
     verifier. Build's verifiers are `code-review`, `security-review` and `verify`. Refine's
     verifier is `verify`.
   - `plan-irreversible-unapproved`: a step marked `irreversible` with no `approve` whose `before`
     names it.
   - `plan-step-unbudgeted`: a step with no `budget.attempts`.
2. **Each rule is an error,** reported with the plan's path and the step. `check` exits non-zero on
   one, as on a registry validation error. The assess writer runs the same `validatePlan`, so a plan
   it writes never fails `check`. The rules catch a hand edit.

**Invariant.** Covered by FF-22901, because `validatePlan` lives with the vocabulary.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
|---|---|---|---|
| FF-22901 | The step vocabulary, its canonical order, step scopes, the default plan and `validatePlan` have one home, `packages/contracts/src/work-plan.mjs`. No other source module spells the step list. | `test/arch/loop/acd-plan-vocabulary-one-home.test.mjs`, registered in `test/arch/loop/index.mjs` — registered (229/00) | ADR-001, ADR-008 |
| FF-22902 | Only the assess writer writes `execution/plan.json`, and it calls `validatePlan` before writing. | `test/arch/work/acd-plan-written-only-by-assess.test.mjs`, registered in `test/arch/work/index.mjs` — registered (229/00) | ADR-002 |
| FF-22903 | `decideLoopPhase` and `settleStoryCycle` take their next step from `planSteps`. No work-loop module holds its own ordered phase sequence. | `test/arch/loop/acd-loop-reads-the-plan.test.mjs`, registered in `test/arch/loop/index.mjs` — registered (229/02) | ADR-003 |
| FF-22904 | Every move to `done` reaches `plan-gate.mjs`. The plan gate's evidence rules live only there. | `test/arch/work/acd-accept-runs-the-plan-gate.test.mjs`, registered in `test/arch/work/index.mjs` — registered (229/03) | ADR-004 |
| FF-22905 | No `work:loop` descriptor declares `stop`, `resume`, `reclaim`, `handOff` or `handOffStart`. `work:stop` and `work:resume` route to the work-loop lifecycle, and the run-lineage module answers only `work:run-retry`. | `test/arch/loop/acd-lifecycle-verbs-own-stop-and-resume.test.mjs`, registered in `test/arch/loop/index.mjs` — registered (229/05) | ADR-006 |
| FF-22906 | Old run-record values are translated in `packages/contracts/src/legacy-run-values.mjs` alone. No source module compares a run's phase with `"continue"` or names `loop:autonomous-cascade`. | `test/arch/loop/acd-legacy-run-values-one-home.test.mjs`, registered in `test/arch/loop/index.mjs` — registered (229/06) | ADR-007 |
| FF-22907 | The bundle ships no `continue`, `autonomous` or `loop-diagram` command on any runtime or prompt version. No source or asset names `aof:continue`, `aof:autonomous` or `aof:loop-diagram`. | `test/arch/work/acd-renamed-commands-gone.test.mjs`, registered in `test/arch/work/index.mjs` — registered (229/06, 229/07) | ADR-007 |
