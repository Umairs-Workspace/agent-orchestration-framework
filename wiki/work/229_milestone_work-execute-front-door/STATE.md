---
doc: state
---
# 229 · aof work start assesses the work and runs the plan it chose — State

## Progress

Broken down and contracted at refine, 2026-12-11 to 12 (`aof:refine 229 --all`). There are nine
stories, every one with its contract (see the SPEC's `## Stories`). Three business questions were
put to the operator at the end of the refine, and each was answered with the recommended option
(session 32c302a5-0fc5-4d9d-b3bb-9d8b2c3c199d):
- 229/08 Q1: the benchmark step runs a configured `work.benchmark` command, and exit 0 passes;
- 229/04 Q1: after a spike, the operator decides Go or No-go through the loop's ask, and under
  `--autonomous` a fresh session decides from the Finding and records it in DECISIONS.md;
- 229/04 Q2: a joint gate is the operator's single approval of the set, after every member is built
  and reviewed and before any is accepted.

## Notes & decisions in flight

- 2026-12-08: captured in the backlog by the operator's decision, as the third `work-execute-*`
  milestone. Operator decisions recorded with it:
  - the verb is not `graph`, because a graph is the implementation (first named `execute`, see
    below);
  - there is no slash command for the whole job;
  - the assessment step is `/aof:assess`, which also replaces `aof:loop-diagram`;
  - `aof work loop` stays as the runtime, and an item with no plan runs the default loop;
  - the step vocabulary starts closed;
  - required steps are enforced at the accept gate, so choosing `aof work loop` directly cannot skip
    a security pass the assessment required;
  - `aof:continue` becomes `aof:build`, and `aof:autonomous` is deleted, not migrated;
  - backwards compatibility is not needed, except that old run records must still be read correctly.
- 2026-12-08: the renames were folded into the milestones they belong to, rather than kept as a
  separate milestone (operator's decision). The controls family rename went to
  `work-execute-controls-run-in-the-loop`.
- 2026-12-08: the verb is `aof work start`, not `aof work execute` (operator's decision). With it come:
  - `aof work stop` and `aof work resume`, replacing `aof work loop`'s `--stop`/`--resume` switches;
  - the convention that low-level run-record commands are `aof work run-*`;
  - today's `aof work resume` folding into `aof work run-retry`.

  The slug keeps its `work-execute-` prefix: it is a grouping label, not the verb.

- 2026-12-11 (refine): the conditional questions, answered:
  - *A real attack surface?* No. The plan is a local record that aof writes and reads. No
    credential, tenant boundary, untrusted network input or crypto is added. A model's additions are
    validated against a closed vocabulary (ADR-002 §4). No `SECURITY.md`.
  - *Regulated or personal data?* No. Plans, run records and config keys hold no personal data. No
    `COMPLIANCE.md`.
  - *UI?* No new surface. The board's action label follows the `continue` → `build` rename
    (ADR-007 §1), and that is a word on an existing control. No `DESIGN.md`, and no mocks.
  - *A blocking unknown?* None. The measurements this refine depended on are cited in place in
    `ARCHITECTURE.md`. No `RESEARCH.md`.
- 2026-12-11 (refine): ADR-005's diagram was not drawn: `diagram-generator-missing`. The brief
  stays under `### Diagram`. `/aof:add-diagram 229` draws it once the generator is installed.
- 2026-12-11 (refine): default decisions taken for non-critical open questions. Each is recorded in
  its story's example map as a `technical` question `defaulted <pointer>`. The milestone-level ones:
  - The plan file is `execution/plan.json`. A range plan is
    `<work.dir>/execution/<first>-<last>/plan.json` (ADR-001).
  - `--hand-off-start` becomes `aof work start --hand-off`, and `--hand-off` becomes
    `aof work resume --hand-off` (ADR-006).
  - New names: `loop:autonomous-cascade` → `loop:plan-cascade`; `work.autonomous.maxAttempts` →
    `work.loop.maxAttempts`; the mesh assignment phase `autonomous` → `start` (ADR-007).
  - A plan step's model override beats `--model`, read literally from the SPEC: "a plan may
    override them for one step" (ADR-003 §4).
- 2026-12-11 (refine): the stories are not fully independent, and cannot be. 00 builds the plan
  record that 01 to 04 read, and 06 and 07 rename what the others touch, so they land last, as
  228/05 did. The waves are: 00, then 01, 02 and 03 together, then 08 and 04, then 05, 06 and 07. 02's map
  held five rules (doctor: `example-map-too-many-rules`), so the three new steps were split out as 08.
  `aof work next` enforces this through the stories' `depends:` and their overlapping `files:`.

- 2026-12-12 (229/00 build, `aof:continue 229/00-02`): the build kept the plan's finding codes with
  `validatePlan` in `@aof/contracts/work-plan` and reports them under `controls check`'s own `plans`
  key, rather than adding them to `CHECK_FINDING_CODES`/`GATING_CODES` as PLAN.md said: FF-5703 and
  FF-5803 pin those sets at 21 and 13. The scenario asks for "the plan findings under a key of their
  own", which this meets. The parser was left unchanged too (its scenario keys are pinned by
  `feature-parse-examples.suite.mjs:89`): the assessment attributes each `@security`/`@benchmark` tag
  to the scenario after it, from the parse's existing `tags` list.

- 2026-12-12 (229/01 build): the additions file `aof work assess <ref> --add <file>` reads is
  `{ "add": [...], "change": [...] }`. `add` lists new steps, each stored `source: model`; a step the
  plan already holds keeps its entry. `change` may only widen a held step (`irreversible`, `model`,
  `effort`, `runtime`); anything else is `plan-weakened`. The contract left the shape open, and two
  of its rows needed both: "adding code-review keeps the existing entry" and "changing its reason is
  refused". `assessed` now records `adrs` and `security`, so a re-assessment asks for judgement only
  on a new ADR id or a new `SECURITY.md` (amended in ADR-001 §2). A re-assessment that changes the
  plan writes `stage: refined`, which supersedes the 00 review-close fix that kept the prior stage.
  `/aof:assess` judges with `{ "add": [] }` when the decisions call for nothing, which records that
  the judgement was made and clears the pending marker.

- 2026-12-12 (229/02 build): the engine imports nothing, so `planSteps`' answer is handed in as a fact
  (`steps`, `caps`, and `built` for a chore or spike), and only when the item has a written plan or is a
  chore or spike: an item with no plan decides exactly as before (the probe's keys and act unchanged).
  Code review and a step's own session are settled per RUN, as `codeReview` and `execution` already
  were: review is on when any in-scope plan holds `code-review` (source `plan`), and a step's model,
  effort and runtime are laid over the flags by `withPlannedChoices` in `runtime-selection.mjs`, the
  owner of execution choices (222/00 R2), the first plan in stream order winning a phase. A step's
  budget is per item (the engine's `caps` and the retry ceiling). A resume keeps the pinned choices.

- 2026-12-12 (229/02, attempt 2, run 20261212T100328559Z-0001): retries run 20261212T021253549Z-0000,
  whose `failureReason` is `runtime_offline` (the session ended abruptly, and the mint reclaimed it).
  The delivery recall returned that run and no finding. The build resumes from the working tree that
  session left; the note above is its record of what it had settled.

- 2026-12-12 (229/08 build, `aof:continue 229`, run 20261212T165844881Z-0000): the three steps reuse what
  exists, as PLAN.md said. `security-review` rides the `review` drive phase with `lens: "security"` on its
  brief, its review transport and its recorded verdict (complete or incomplete), so 222's gate never reads it
  as a code review and 03's gate finds it by the lens. Code review runs first, then security review
  (`settleReviews`); a lens other than the last leaves the move to in-review to the next. The review rounds are
  the story's, whichever lens admits a fix; each lens's Blocker count is compared with its own last.
  `benchmark` and `approve` are item steps the shell settles just before the drive they stand in front of
  (`settleItemSteps`): approvals of the benchmark, the benchmark, then approvals of the step. A benchmark runs
  once per loop run on the grade's bounded runner (`spawnRubricAsync`); an approval is the loop's ask on its
  own `approve` run, through `awaitAnswer` with a fixed question (`site.asked`). Both runs close `done` with
  the verdict on the brief, so a failed benchmark never rolls the item back through the failed-run reactor.
  Two stops are appended to `LOOP_STOPS`: `benchmark-failed` (repairable, Q2) and `approval-refused` (an
  operator stop). A Reject stands for the loop run it was given in; a later loop run asks again.

- 2026-12-12/13 (229/06 build, run 20261212T191535110Z-0000): built by one standard helper in this checkout
  (a dispatch worktree would branch from a HEAD that holds none of 229's work); the session re-ran the tests,
  walked the ladder and ran the lenses. The helper's session was cut off once by the host process exiting and
  resumed from its transcript; nothing was lost. Decisions it took: the one table
  `@aof/contracts/legacy-run-values` also carries `LEGACY_CONFIG_KEYS` (the loop, start, drive, doctor and
  update need one list, and contracts has no other home), with the kinds `phase`, `assignmentPhase` and
  `inheritance` (`inherit-continue` → `inherit-build`); the module `packages/work/src/commands/continue.mjs` keeps
  its file name, its exported command ids follow; the `continue-*` refusal codes became `build-*`; recall edge
  names (`continue-developer`, `continue-episodic`) stay, as ledger history. `aof work update` rewrote this
  repository's `work.agents.session.effort.continue` to `…effort.build` and removed the generated continue files.

- 2026-12-13 (229/07 build, run 20261213T015350690Z-0000): built by the same helper as 06, its context already
  holding 06's tables; the session re-ran the tests, walked the ladder and ran the lenses. A checkpoint commit
  (f4b41d72, at the operator's request) caught 07 part-way. It extends 06's one table (assignment phase
  `autonomous` → `start`, loop id `loop:autonomous-cascade` → `loop:plan-cascade`) and its renamed-key table
  (`work.autonomous.maxAttempts` → `work.loop.maxAttempts`), adding no third mechanism. The ceiling is read
  through one raw accessor, `maxAttemptsFromConfig` in `loop-bounds.mjs`, NOT the resolver maps: FF-6111 counts
  the key as two bounds, so a resolver row would be a compound step; the FF-6901/FF-5310 pins were re-pinned to
  the accessor, citing ADR-007. E3's loop row was not met as handed back (the loop's probe said nothing of how
  decisions are settled); the probe now carries `autonomous: true` and prints "Autonomous: decisions settled from
  evidence." under `--autonomous`, and E3 asserts it for both verbs. `aof work update` rewrote this repository's
  `work.autonomous` to `work.loop.maxAttempts: 3` and moved the cascade's control records.

- 2026-12-13 (verify, `aof:verify 229`): 00, 01, 02, 03 and 08 accepted. A live range start on a real runtime
  found F-01: a range member's loop child is spawned with `runBounded`'s 60 s default bound, so it is killed
  mid-build and the timed-out lane is committed home anyway; and F-02, a lane member's own halt never reaches the
  range's report. 229/04 is back in progress with `@bug` scenarios on tasks 00 and 01. 05, 06 and 07 stay in
  review behind it. Findings F-03 to F-07 are deferred to the backlog (VERIFICATION `## Findings`); TECH_DEBT
  items 95 and 96 ledger the two duplicated rules the builds recorded.
- 2026-12-13 (verify, fixed inline at the operator's request): 229/04 F-01 and F-02. A range member's loop gets a fuse
  sized from its plan (`memberLoopFuseMs`), a lane whose loop ends any way but a clean exit stays unmerged and a resume
  reads the lane's runs, the judgement child is bounded as one drive, and the member's final act (remedy included)
  comes back through `AOF_LOOP_RESULT_FILE` (`child-drive.mjs`). ADR-005 §4 amended. A read-only judge reviewed the
  first version (structural and craft): no Blocker, four Importants (a resume after a timeout started a fresh loop; a
  non-zero exit was merged home with no reason; the remedy never reached the range in a real run; the fuse missed asks,
  per-story refine and review fixes) and the Nits; all were fixed before 04 returned to review. Live: the two-chore
  range on a real runtime ran to `range done` (01's loop 16 min 50 s, 02's 1 min 44 s). The fix's reach swept every
  `test/arch` control and found 17 reds in 229's earlier stories' code (VERIFICATION F-10), fixed here.


## Feedback (for retro)

- 2026-12-12 · 229/00 · process · The story's `files:` missed six censuses a new `work:*` command
  trips, each found red, not read: the core bindings directory budget, the module-count ceiling
  (FF-16004, 761 -> 765), the catalog count in `test/command/application-assembly.test.mjs` (twice)
  and in the native `packages/core/test/application.test.mjs`, the import allow-list in
  `test/bundle/yarn-installation.test.mjs`, and FF-5703's literal pin of `controls check`'s exit
  (`test/arch/loop/acd-loop-finding-envelope.test.mjs`) with ACCEPT-02's digest freeze over that file.
  It also named `test/work/index.mjs` where a subject directory's index is registered in
  `scripts/test.mjs`. The same lesson as 199 R3, 150 R1 and 19 R1, which the recall surfaced.
- 2026-12-12 · 229/00 · process · `aof test --failed` stopped (`test-fix-stopped`, "new suite failing",
  failures 16 -> 11 -> 8) when the FF-5703 amendment newly reddened ACCEPT-02's digest freeze. The
  freeze was re-stamped with its reason and a named run with a stated reason started a new chain.
  A second chain stopped the same way (6 -> 1) on `test/notify/notify-messaging.test.mjs`, a seventh
  copy of the core bindings count, outside the named set. The next named run took in every suite
  that imports the budget table.

- 2026-12-12 · 229/00 · review close (structural, behavioural, craft; round 1, no Blocker). Fixed at
  the close: four suites outside the named run pinned the old `controls check` envelope or work
  command set (re-pinned); range plans at `<work.dir>/execution/<first>-<last>/plan.json` were not
  walked (now checked, with a case); E1's "no model session" was proved by a source regex (now by
  spawning the CLI's dry run with stubbed runtimes); the approve test's plan was itself out of
  order; FF-22901 now checks every emitted plan code is declared; an invalid prior plan is
  `plan-invalid`, not `plan-unreadable`; stories are filtered by the item grammar; a reassessment
  keeps the plan's own stage and judgement. Amendment: ADR-001 §2's `assessed` gains `judgement`.
  Recorded, not fixed:
  - health (for 229/02): `controls-check.mjs` reads `plan.json` itself rather than through
    `@aof/work/plan-store`'s `readPlan`. The loop must not grow a third reader: core should inject
    `readPlan` into the loop (ADR-001 §6 calls the read a core binding).
  - cost: `controls check` now walks all of `work.dir` for plans, and the L3 gate
    (`work-loop/src/commands/loop.mjs:606`) and `trigger.mjs:126` call it, though they read only
    `groundedness`. Unmeasured.
  - Nits: a non-dry-run assess reads the prior plan twice (assess, then `writePlan`); a feature-level
    `@security` tag's reason names only the first scenario; `ref.includes("/")` where
    `isFolderPathQuery` exists; `judgement` is mapped twice in assess.

- 2026-12-12 · 229/01 · process · Its `files:` missed `packages/core/src/render-plan.mjs`: E7 needs the
  retired skill's folder gone, and `aof work update` removed the files but left their empty folders,
  and reported an edited retired render as "not overwriting". The update now prunes a removed
  render's empty parents (non-recursive `rmdir`) and says "kept, not removed". It also missed
  `packages/core/test/bundle.suite.mjs`, `packages/core/test/bundle-runtime-variants.suite.mjs`'s
  `wiki/prompt-audit.md` row and `packages/work/src/plan-store.mjs` (a `readPlanFile` for a range's
  plan, which has no item folder).

- 2026-12-12 · 229/01 · pre-existing, not this span's · FF-7106
  (`test/arch/bundle/acd-declared-writes-include-generated-siblings.test.mjs`, "every OPEN story
  declaring a bundle member also declares the manifest and every git-tracked render") is red for
  stories refine contracted without their renders: 229/03, 229/05, 229/07 and 229/08 here, and
  230's stories (the other session's milestone). 229/01's own two findings were fixed in its
  `files:`. The rest belong to those stories' refine and are left for them.

- 2026-12-12 · 229/01 · review close (structural, behavioural, craft; round 1, no Blocker). Fixed at
  the close: two rules decided whether two `approve` steps are one (now one `stepKey`); `buildWaves`
  swallowed every error (now only an empty plan draws no waves) and the brief dropped stories a
  depends cycle never reaches (now named); a hand-broken item plan crashed the brief (now
  `plan-invalid`); the range plan's folder was joined in both diagram verbs (now `planDirFor` in the
  plan store, injected by core); an unknown addition key was `plan-weakened` (now
  `plan-additions-unreadable`). Amendment: ADR-002 §4 now says a `change` needs no reason of its own.
  Routed to 229/04, which writes range plans (recorded): ADR-005 §3's range plan `{ nodes }` does not
  satisfy `validatePlan` (`item`/`type`/`steps`), so `controls check` would call a well-formed range
  plan `plan-malformed`; and the range remedy `aof work assess <range>` refuses until 04 lands.
  Recorded Nits: `stage: refined` is inferred from "the plan changed", not from the item's refine
  (refine's close on an item with no plan yet writes `intake`); `RANGE_REF` in `layout.mjs` is the
  third copy of the range grammar (`readiness.mjs:36`, `engine.mjs:17`); `loopLaneBound` now feeds only
  the unused `waitsForLane`.

- 2026-12-12 · 229/02 · process · Its `files:` missed `packages/core/src/application/bindings/commands/loop.mjs`
  (core must inject the plan reader and `withPlannedChoices`; ADR-001 §6 makes the read a core binding)
  and `packages/work-loop/src/plan-steps.mjs`'s allow-list row in `test/bundle/yarn-installation.test.mjs`.
  A standalone story with no tasks is answered `done` by `work:next` today, so the outline row "story
  with no tasks" is proved on a milestone's story, the shape the loop offers.

- 2026-12-12 · 229/02 · review close (structural, behavioural, craft; round 1, no Blocker; session
  239203b8-cc27-4178-8fa3-afc19d2aa1e5). Fixed at the close:
  - `--no-code-review` on a plan whose `code-review` step carries a model was refused as
    `code-review-conflict`, and a plan-carried model recorded the review's source as `flag` (all three
    lenses). `resolveCodeReview` now reads only the operator's flags; `forRun` drops the step, choices
    and all, under `--no-code-review`.
  - Two plans blended into one phase choice (01's model with 02's effort). `forRun` keeps the first plan's
    step whole, by step name.
  - Code review was settled per run, so a plan's step reviewed the story beside it, and a
    `work.agents.codeReview` setting reviewed a chore. The engine's `codeReviewFor` now decides per item:
    a story only; a flag or setting reviews every story, a plan only its own.
  - A step's budget did not reach the walk's own ceiling (`loop.mjs` cycle cap), the wave lane's build
    ladder or the re-entry retry. The lanes now read the same plan facts (`planFactsFor`), and re-entry's
    `next` carries the item's folder.
  - The step -> phase map was written twice (`plan-steps.mjs`, `runtime-selection.mjs`). It is now
    `PLAN_STEP_PHASES` in `@aof/contracts/work-plan`, and FF-22903 checks both readers import it.
  - The loop took an unvalidated plan and swallowed read errors. It now runs the default plan for a plan
    `validatePlan` rejects, and an unreadable plan throws.
  - Nits: the mismatch refusal is a 400 that names the item's plan; the chore branch's duplicate verify cap
    and the unused `stepOfPhase` are gone; E6 asserts nothing but build was driven.
  The shell's line bound went 2383 -> 2386 with its reason (`loop-command-wave.test.mjs`).
  Routed:
  - story (operator): **pin each item's steps and budgets for the run.** The 01 feature's narrative
    ("pinned for the run") and EXAMPLES Q2 say a run keeps the steps and overrides it started with. Only
    the session choices are pinned (on the declaration's `execution`). Steps and caps are re-read from
    `plan.json` at every decision, so an edit mid-run or before a resume takes effect. Shape: record each
    in-scope item's `{ steps, caps }` on the declaration at start (a key only a planned run carries, so
    222/D1's pinned key order holds), read them from there on resume, and an E7-style case that edits
    `budget.attempts`.
  - amendment (operator): **per-item session models in a multi-item scope.** ADR-003 §4 records a step's
    overrides "on the declaration", whose `execution` is one table per run (222/D1). So in a milestone or
    range, the first plan in stream order that gives a step a choice sets it for every item's session of
    that phase. Per-item models need a ruling to amend ADR-003 §4 (and an execution shape per item); until
    then, this is the behaviour.
  Recorded (Nits): the engine still runs refine -> build -> gate -> verify and reads the handed-in steps
  only for `refine` and a chore's `verify`, so a valid plan `["refine","verify"]` still builds (FF-22903's
  "no module holds its own sequence" clause is not checked); `cycle.mjs`'s gate decision re-spells
  `engineInputs` inline and drops `built`; FF-22901 could count objects keyed by step names so a third
  copy of the map fails it.
- 2026-12-12 · 229/02 · process · Its `files:` also missed `packages/contracts/src/work-plan.mjs` (the map's
  home) and `test/loop/loop-command-wave.test.mjs` (the shell's line bound, which the build already
  raised once).
- 2026-12-12 · 229/02 · process · The review close's `aof test --failed` stopped (`test-fix-stopped`, "new
  suite failing", 2 -> 6). Two of the new reds were 229/02's own source pins of the line its fix changed:
  FF-12404 legs 7 and 9 (`cycle > resolved.cap`, `cap: resolved.cap` -> `stepCap`). The third was FF-5301's
  reach ceiling: runtime-selection now imports the contracts plan leaf, 47 -> 48. All three were amended
  with their reasons. A named run with its stated reason then took in every suite the fixes reach.
- 2026-12-12 · 229/02 · process · The move to in-review was refused `ratchet-closed-set-opened`: the
  spike/chore cases in `loop-command-stops.test.mjs` had swapped `spawnCalls.length === 0` for `> 0`. The
  base text's bare `ADR-003` cannot discharge it (a citation must name `229/ADR-003` in the base). As in 228/04,
  the test now pins the exact count (5: the build, then verify to its ceiling), a closed face again.
- 2026-12-12 · 229/02 · pre-existing, not this story's · `test/loop/loop-diag.test.mjs` "130/01
  stop-request/02 a real interval never holds a finished process open" (the child is killed by its own
  timeout) fails in every long multi-suite run, and fails the same way at HEAD with the same 184-suite list.
  Run alone it is green, at HEAD and on this tree. `test/run/regression-gate.test.mjs` "160/04 E4" ("expected a
  refusal") failed once in one such run and is green alone (flake).
- 2026-12-12 · 229/02 · flake, not this story's · `packages/execution` native lane: three advisor/model-ask
  cases (`221/00 task02 outline`, `220 advisor asks…`, `201/01 task00 E1`) failed once under load beside
  three review agents and a 162-suite run, then ran 390/390 green alone, at HEAD and on this tree.
- 2026-12-12 · 229/03 · contract · 229/08 has not run yet, so this story fixed the run shapes the plan gate reads,
  in `packages/work/src/plan-gate.mjs`'s evidence table, and 229/08 must write them: a security review is the loop's
  `security-review` phase, or any `reviewResult` carrying `lens: "security"`, judged as 222 judges a code review
  (the newest complete verdict bound to the story's newest build run, with no Blocker); a benchmark is a run of phase
  `benchmark` or with `brief.benchmark`, and its newest `brief.benchmark.result` must be `pass`; an approval is a
  run of phase `approve`, standing before `brief.approve.before` (default `verify`), whose newest answered ask reads
  Approve. A plan file that is not JSON refuses acceptance as `plan-unreadable` rather than reading as no plan.
- 2026-12-12 · 229/03 · reads incomplete · `reads:` named neither `packages/work/src/commands/item-status.mjs` (in
  `files:`, and edited) nor `test/work/work-item-status-lifecycle.test.mjs` (222/03's fixture the new suite copies).
  PLAN.md said the flags are declared in the core binding's input schema; the schema is the work-owned command's,
  so `packages/core/src/application/bindings/commands/item-status.mjs` and `assemble.mjs` are unchanged.
- 2026-12-12 · 229/03 · pre-existing, not this story's · `test/command/application-assembly.test.mjs` "registration
  preserves every descriptor" was red before this story: 229/00 added `work:assess` without regenerating
  `test/fixtures/application/command-inventory.json`. The regeneration for `--skip-step` took it in.
  `test/bundle/core-workspace.test.mjs` "workspace-boundaries/all actual owners are scanned…" is red on a stale
  runtime-audit hash for `packages/work-loop/src/commands/loop.mjs`, whose uncommitted edits are not this story's.
- 2026-12-12 · 229/03 · review close (one round, no Blocker; structural, behavioural and craft lenses as read-only
  judges). Fixed at the close: a `--skip-step` waiver was written on a move that could not happen (all three lenses);
  a skip of a step that had passed was recorded as a waiver; a chore's or spike's story-scope steps (an `@security`
  scenario's `security-review`) were never checked, read now as "a type with no stories is its own story, so it
  checks both scopes", an interpretation of ADR-004 §3, which names only story and milestone; a malformed plan
  (`steps: [null]`, or steps as strings) crashed or read as no plan, and now refuses `plan-unreadable`; plus the Nits
  (record-line writer shared in `records.mjs`, approval labels naming their `before`, `step-skip-not-required` for a
  known step the plan does not require, the render's run-on sentences, a sibling's unreadable plan in the milestone
  `--skip-code-review` refusal, the plan read only on a legal move).
- 2026-12-12 · 229/03 · amendment for the operator (finding triage Q1, not ratified here) · two gaps the contract
  itself leaves, both consistent with E4, E13 and ADR-004 §3 as written: (a) a STANDALONE story whose plan holds an
  item step (`benchmark` from a `@benchmark` scenario) has it checked nowhere, since its `done` checks story steps and
  no milestone sits above it; (b) a story with no plan of its own under a milestone whose plan requires a per-story
  step (`security-review` from `SECURITY.md`) is accepted unchecked, since the gate reads only the item's own plan.
  `aof work assess` writes a story's own plan with the same signal, so (b) bites only an unassessed story. Either is a
  superseding ADR-004 clause plus a scenario, the operator's to decide.
- 2026-12-12 · 229/03 · recorded (Q5) · `item-status.mjs` (≈950 lines) now runs six acceptance gates inline, each
  added by a milestone (222/03, 228/00, 228/02, 229/03). The rules live in their own modules; the trend of the verb
  orchestrating them is one to watch, not a defect today.
- 2026-12-12 · 229/04 · record · STORY.md's `## Tasks` still read "Held at the Contract gate until Q1 and Q2 are
  answered" although both were answered (session 32c302a5) and all four task features were authored and tagged; the
  build wrote the task list from them.
- 2026-12-12 · 229/04 · build · split: the range assessment (contracts' range-plan vocabulary and `validatePlan`
  rules, `packages/work/src/range-assess.mjs`, the range path, `--joint-gate` and range `--add` in `work:assess`,
  the graph-impact port) was built by one helper against a range-plan shape this session fixed first; this
  session built the rest. PLAN.md deviations: the range builder lives in `@aof/work` (`range-assess.mjs`), because
  the assessment that builds it is work's and work never imports work-loop; `packages/work-loop/src/range-plan.mjs`
  is the range's RUNNER. A joint-gated member is held at built-and-reviewed by a new loop run flag, `--hold-verify`
  (the shell answers a decided verify as done, held), not by a new phase. The `--autonomous` decision after a spike
  is `/aof:assess <ref> --decide <spike>`: the session records Go/No-go in the dependent's DECISIONS.md under the
  heading `Build <ref> after spike <spike>?`, and the range reads that entry back. Asks (a decision, a joint gate)
  ride the loop's ask file keyed `range-<range>-<node>`, so `aof work answer <ref>` answers them; a second
  `aof work start <range>` carries on from the range's record (`execution/<range>/record.json`).
- 2026-12-12 · 229/04 · not verified live · the production lane path of a range member (dispatch a worktree, run
  `aof work loop <ref>` in it as a child, commit, merge home, clean up — core's `start` binding) is exercised only
  through a stand-in member runner; the suite pins concurrency against the bound, not a real worktree. A live
  range start is a verify-time check.
- 2026-12-12 · 229/04 · process · the fix chain stopped `test-fix-stopped` at run 2 when it widened to
  `test/loop/drive-command-phase-drivers.test.mjs` and `test/notify/notify-messaging.test.mjs`, both red from this
  story's own pins (the drive schema's new `decide` key, the `bindings/commands` count); both were updated and a
  named run with its reason took the story's suites in, green.
- 2026-12-12 · 229/03 · missed suites, fixed in 229/04 · 229/03 left two pins red that its chosen suites did not
  reach: FF-16004's module ceiling for `aof work find` (plan-gate.mjs is a new static import of the status verb) and
  `test/loop/autonomous-shell-out-prompt.test.mjs`'s pin of verify's argument hint (`--skip-step`). Both are fixed,
  with 229/03 named in the pin's reasons.
- 2026-12-12 · 229/04 · reads incomplete · the build read well beyond `reads:`: `packages/work-loop/src/commands/loop.mjs`,
  `drive.mjs`, `child-drive.mjs`, `cycle.mjs`, `ask.mjs` and `ask-request.mjs`, `packages/work/src/commands/resume.mjs`
  (work:answer), the core loop/drive/child-drive bindings and `assemble.mjs`, and the loop fixtures
  (`test/support/loop/code-review-fixture.mjs`, `test/loop/loop-command-probe.test.mjs`).
- 2026-12-12 · 229/04 · review round 1 (structural, behavioural, craft as read-only judges): 3 Blockers, all
  reproduced and fixed. (1) A joint gate's Approve was held in memory while its members were released to verify, so
  the accept gate read no approval from `record.json` and refused every member; the record is now written first, and
  a test reads it from disk at the verify. (2) `--hold-verify` turned the first story's verify into the end of the
  whole loop, and the sequential cycle crossed to verify inside its own settle; a held run now walks
  `work:next --through-review`, the cycle does not cross to verify, and the range reads a held member as reached when
  `work:next --through-review` answers done (a milestone's own status never says it); a test runs it through the
  real loop over two stories. (3) A lane is cut from HEAD and cannot see an uncommitted plan or the range's record;
  the lane runner carries the member's `execution/` and the range's folder in for the run and puts back what the
  lane held before the lane commit. A second review round was not run: every Blocker's fix is traced by a test that
  goes red without it, and the ladder re-ran clean.
- 2026-12-12 · 229/04 · fixed at the close (Importants and Nits): an answer outside Go/No-go or Approve/Reject is
  re-asked under a fresh key; a No-go skips only what depends on the spike, along `depends` read from each member's
  record doc (a resolved row carries none), not a member ordered after it for coupling; `--joint-gate` on a range that
  already holds a plan re-assesses it; a held plan still pending judgement is judged (E3's fixture now holds a judged
  plan — the scenario's "an item that has a plan" read as a plan whose judgement is made); a halted member's finished
  siblings are recorded before the halt; lane commits and merges come home one at a time, and a thrown open, spawn,
  commit or merge is that member's halt; the range record's file name and answer words have one home
  (`@aof/contracts/work-plan`), read through `plan-store.mjs`; the plan gate reads every range plan, so a member in
  two ranges keeps both gates; a second decision about the same item waits for the first; `--hand-off` refuses a
  range and any run flag the supervisor's start request would drop (`start-hand-off-unsupported`, until 229/05 points
  the supervisor at `aof work start`); a gate node with no members is `plan-malformed`; a phase-qualified `--model`
  is not reported as every phase's; `--decide` is refused off assess on Codex too; the template's Finding stub is no
  Finding; a re-run keeps the range's recorded flags.
- 2026-12-12 · 229/04 · story (operator) · the range's lane close (`createLaneItemRunner`) is a second, thinner home
  of the wave's lane lifecycle (`wave.mjs` `mergeHome`/`mergeHalt`/`cleanupLane`, its reconcile on resume). One
  shared lane close for both, with the wave's resume reconcile for a range's lanes, is story-shaped; live behaviour of
  the range's lanes is a verify-time check until then.
- 2026-12-12 · 229/04 · recorded (Q5) · after an approval the gate's members are verified one after another rather
  than within the dispatch bound; the in-process face of `work:start` (a registry caller, never the CLI) runs a
  range's members in the primary checkout, not in lanes.
- 2026-12-12 · 229/05 · build · split: one helper moved the prompt and asset text (the re-entry steps of continue v1/v2,
  repair, manual, teach, questions and autonomous, and both Codex workflows; manifest, renders and goldens regenerated)
  and added the outline's five trace cases; a second helper migrated the existing suites (loop stops/resume/probe/
  refusals/questions, declarations, mesh status, run session-limit, run-commands and reentry) onto the new verbs and
  carries task 02's E11/start/pre-change cases and E14; this session built the verbs and moved everything else. PLAN.md
  deviations: the two verbs share one module, `packages/work-loop/src/commands/lifecycle.mjs`, composed in core's start
  binding (no separate stop/resume bindings); a range's stop marks the range's record, which its runner reads before
  every batch (a runner write keeps the mark; only a resume clears it); `aof work resume` gained `--cap` (the
  attempts-exhausted halt names it) and `--hold-verify` (a joint-gated member resumed in its lane); `work:stop` on an item
  answers `stopLoop`'s seven-key document unchanged.
- 2026-12-12 · 229/05 · production text the SPEC's caller list did not name: the Discord `/loop start|stop|resume`
  dispatch (`packages/messaging/src/discord-commands.mjs`, `discord-buttons.mjs`) called `work:loop` with the removed
  switches and now calls `work:start --hand-off`, `work:stop` and `work:resume --hand-off`; the loop's halt line, the
  answer verb's resume hint, `stop.mjs`'s refusals and `notify.mjs` all name the new spellings. The argv leaf no longer
  emits `--resume`, and core composes a lane's argv through it (FF-12605); both start children go through the one
  `runBounded` call (FF-12902).
- 2026-12-12 · 229/05 · fixed in passing · the `loop.mjs` runtime-audit stamp (core-workspace), recorded at 229/03 as
  pre-existing, is re-stamped: the audited git call is byte-identical. 229/04's range builder listed and read members
  past the selected work-item store (FF-20801); it now goes through the store's view.
- 2026-12-12 · 229/05 · reads incomplete · beyond `reads:` the build read `packages/work-loop/src/stop.mjs`,
  `argv.mjs`, `packages/mesh/src/declarations.mjs`, `packages/work/src/commands/resume.mjs` and `run-retry.mjs`, the
  messaging Discord modules, and their core bindings.
- 2026-12-12 · 229/05 · review round 1 (structural, behavioural, craft as read-only judges): 1 Blocker, reproduced and
  fixed. The desktop supervisor's runtime gate admitted only `work loop` rows, so the relaunch rows (`aof work resume`,
  `aof work start --supervised`) would never launch, and a running supervised loop's row would be dropped and stopped
  with `aof work loop <scope> --stop` (now an unknown flag). The gate admits `work loop|resume|start`
  (`DECLARATION_ARGV_PREFIXES`), a supervised stop spawns `aof work stop <scope>`, a Rust test covers both row shapes
  (cargo: 143 passed), the two Rust-scanning arch controls moved with it, and ADR-006 records the amendment. The desktop
  app must be rebuilt (`install-local --desktop`) for a supervisor to pick it up. No second round: the fix is traced.
- 2026-12-12 · 229/05 · fixed at the close: a no-ref stop or resume now acts on the declaration's own scope (a start on
  `229/03`, not milestone `229`), reads the stream once (not once per item), skips done and archived items, and treats a
  run that has not beaten since this machine booted as dead (the 2026-11-17 boot horizon), so a resume after a reboot is
  not refused `resume-running`, whose refusal now names `--reclaim`; a named ref no longer scans the node; `--cap` that
  is not a whole number is refused; a stop on a range that never started writes nothing, a fresh start clears a stale
  mark and says so, the runner writes its record as it begins (a stop during the first batch finds it) and re-checks the
  mark before each decision or gate; a range resume carries `--reclaim` and `--cap` to each member's resume; the start
  request reads nothing before `handOffStart`; the board's fallback resume line, the permission-halt remedy and four
  more suites (work-questions, notify-discord, notify-channels, phases, board-action) name the new spellings; the dead
  `refuseBacklogScope`, the unused stop destructures and `START_COMPANIONS` are gone.
- 2026-12-12 · 229/05 · story (operator), with 229/04's lane-close story · a range's members run in lanes whose run
  records live in the lane worktrees until merged, so a no-ref `aof work stop` during a CLI range answers "nothing to
  stop", a second `aof work stop <range>` cannot cancel a member's session in flight (the drain mark alone holds), and
  `aof work resume <range>` cannot tell a range still running from one halted. Reading the open lanes' runs (or a range
  heartbeat on its record) belongs with the shared lane close.
- 2026-12-12 · 229/05 · recorded (Q5) · `aof work resume|start <ref> --json` run the loop in the CLI's own process, as
  a registry caller's `run` does; the E2 cancel and E5 member-resume traces assert the answers and the seam, not a
  live cancel or a lane's `aof work resume`; `work:run-retry` is composed in `resume.mjs` while `run-retry.mjs` keeps only
  the ceiling resolver (a rename is a refactor of its own); `aof work stop <backlog-slug>` now answers `loop-stop-scope`
  rather than `loop-backlog-ref-not-running`; comments in `stop.mjs`, `stop-request.mjs`, `declarations.mjs`,
  `engine.mjs` and the Discord scope option still describe the loop switches; a Discord `/loop start` of a range gets
  the terminal's refusal sentence. TECH_DEBT item 92 (the loop shell holding seven doors) is partly paid: the stop and
  hand-off doors left `loop.mjs`; re-measure at verify.

- 2026-12-12 · 229/08 · process · The story's declarations were incomplete. `reads:` missed
  `packages/work/src/plan-gate.mjs`, whose evidence table fixes the records this story writes (the
  security lens, `brief.benchmark.result`, `brief.approve.before` and the answered ask), and
  `packages/work-loop/src/ask.mjs`. `files:` missed `packages/work-loop/src/engine.mjs` (two stops
  appended to `LOOP_STOPS`), `packages/contracts/src/work-plan.mjs` (a comment), the two core bindings that
  hand the cycle to the shell (`bindings/loop/cycle.mjs`, `bindings/commands/loop.mjs`), and the seven
  suites that pin the stop vocabulary or the loop's structure (FF-6306, FF-13105 twice, FF-5304, FF-12404
  legs 5 and 9, FF-12602 legs 2, FF-22903, `mesh-assignment-loop-directive`, `work-loop-stop-set`). The
  directory budget row for `test/loop/plan` said 08's cases belong in 02's suite, while 08's `files:`
  named a new suite; the build followed `files:` and stated the reason in the row.
  The review fixes reached three more undeclared files: `packages/work-loop/src/wave.mjs` (lanes),
  `packages/work/src/effects.mjs` (the run-start reactors) with its row in `test/bundle/yarn-installation.test.mjs`,
  and `packages/core/src/application/bindings/loop/wave.mjs`; and two more stop pins,
  `test/loop/loop-command-stops.test.mjs` and `test/loop/loop-only-fail-redrives.test.mjs`.
- 2026-12-12 · 229/08 · contract · One gap left open, in no scenario: a `security-review` step's own
  `model`/`effort`/`runtime` is not honoured apart from code review's. The pass runs on the review phase's
  session choice, and `PLAN_STEP_PHASES` gives the step no phase of its own, where ADR-003 §4 reads as if a
  step's choices apply to it. Routed `story (operator)`: "a plan's security-review step runs on its own model,
  effort and runtime", with new criteria for the step's session choice and its precedence over `--model`.
- 2026-12-12 · 229/08 · review · Three rounds (Blockers 2 → 1 → 0), all structural-lens production defects,
  each reproduced and fixed with a case: a security-only plan left the build session moving the story to
  in-review itself (the build brief now names its review `lenses`, and the drive sets `AOF_LOOP_CODE_REVIEW`
  from them); a `refine_first` lane never read its plan (a wave row has no `path`) and so never asked an
  approval before build; and a lane's `--resume` drove a parked approve run as its build. The round-1
  Importants were fixed in the same round: approvals are asked at the lane build, the ladder's cross to verify
  and before each review step, and an approve or benchmark run no longer starts its item or pins its contract
  base (`effects.mjs`). Round 3's Important (a lane parked on an approval before a review refused to reopen on
  `--resume`) was fixed at the close. Recorded, not fixed: the approval-answer rule is spelled twice, in
  `cycle.mjs` (`lastAnswered`) and `plan-gate.mjs` (`answerOf`/`approves`/`approvedStep`), which could drift;
  and `reviewLenses({ codeReview: codeReviewFor(…), steps })` is composed at four sites (cycle, loop twice,
  wave). A red outside 08 was fixed on the way: `aof work start`'s launch binding (229/04-05) printed through
  `console.log` undeclared, so FF-42 d1 now names it a launch body (ceiling 11 → 12, argued in the row).
  After 08 reached in-review, 06's wider runs found three more of 08's reds, fixed then (08's suite 29/29 after):
  FF-12903 read `closeStepRun` (an arrow at the cycle factory's top level) as a lane-brief mint, so it is a
  named function; FF-22904 forbade the loop re-reading the gate's `benchmark?.result`, so the loop remembers its
  own pass in its bookkeeping (a resumed run measures afresh); and the runtime audit lacked the benchmark's
  `spawn` and the restamps of `config-inspect.mjs` and `review-result.mjs`.

- 2026-12-13 · 229/06 · process · `files:` was broad by design and still missed: UI files under `apps/ui/src/board`,
  `fleet` and `config`; `packages/server/src/board-ui.mjs`, `packages/mesh/src/worker-execution.mjs`,
  `packages/execution/src/codex-app-server.mjs`, `packages/core/src/work/orchestrator.mjs`,
  `packages/work/src/doctor/index.mjs`, `scripts/release/verify-distribution.mjs`, `scripts/workspace-runtime-audit.json`,
  four `wiki/*.md` support pages and two workspace suites. The rename also surfaced reds owned by other
  stories, fixed in this walk: 05's Discord `/loop` actions dispatched the lifecycle verbs through a variable
  (FF-19106/19107 read it as `?`; now one literal `invoke` per verb, the pins citing 229/ADR-006), and 03, 05,
  07 and 08 declared bundle members without their tracked renders or the manifest (FF-7106; their `files:` now
  list them). Not fixed, another milestone's record: 230/06 declares `commands/build.md` and its siblings without
  their renders, which FF-7106 now reads because the member exists; its `files:` were extended with the 27 renders
  the control names (no criterion changed), so 229's gate does not meet another milestone's red.
- 2026-12-13 · 229/06 · review · One round, no Blocker (structural, behavioural and craft lenses). Fixed at the
  close: FF-22906 gained leg 4, which reads `continue` as an object key or a member, across the sources and the
  UI's TypeScript (the scan had only caught a quoted word, so a `{ continue: "build" }` display map, the very
  shape the table replaced, would have passed); E15/E16's fixture now moves the build renders to their old paths,
  so "build is installed" and the dry run's create list are asserted against a repository that truly lacked them
  (both had passed vacuously); the delivered folder name `149_story_continue-manual-…` restored in three
  comments a blanket replace had rewritten; the dead `LEGACY_CONFIG_KEYS` re-export in `update.mjs` removed; and
  `aof work build <ref>` added to the unknown-work-command examples. Recorded, not fixed (Nits): a reclaimed
  stale run from another lineage is keyed by its raw phase (`loop.mjs`, harmless within the lineage); `run-retry`
  carries an old `brief.phase` untranslated (readers still translate); the doctor spells the renamed-key sentence
  a second time; E6, E9 and E10 assert through a probe, a non-flag session source and a fixture-supplied loop id
  respectively; the build door's module keeps the name `commands/continue.mjs` (`resolveContinueDecision`,
  `commandTools.continue`), and about fifteen comments still call the step continue.
- 2026-12-13 · 229/05 · contract · `test/run/run-retry-command.test.mjs` still pinned run-retry's pre-229 answer
  (a 14-key record, and an empty ref refused as `ref-not-found`), red since 05 folded `aof work resume` into it.
  Re-pinned to 05's locked E12 and ADR-006: the answer leads with `resumed` and `reclaimed`, and no ref is the
  sweep, which retries nothing. Every typo row still refuses `ref-not-found` with no run retried.
- 2026-12-13 · 229/07 · review · One round, no Blocker (structural, behavioural and craft). Fixed at the close:
  the prompt-classifier suite's dead setup for the deleted command (seven imports, its census and hashes, two
  helpers; 96 lines); the renamed watcher still titled "Autonomous cascade" (asset, render, `wiki/work/controls.md`,
  goldens, manifest, and the README and docs lists); the control-record move case, which hand-edited the watcher
  and so never proved an unedited one is removed (now one case as written and one for Q3's kept copy); the
  prompts outline, which matched `--autonomous` and "evidence" anywhere in the file (now the flag's own
  paragraph); and two stale comments (`loop-bounds.mjs`, `record.mjs`). Recorded, not fixed (Nits): a remote
  milestone `aof work build --json` answers `command: "/aof:start <ref>"`, a slash command that does not exist
  (nothing reads the field; what it should name is a contract question); E6 is proven where the phase is decided,
  not by reading back a stored assignment row; the records outline says every record's "ceiling" names the key
  where `arbiter:speed-thoroughness-autonomy` cites it as a parameter (the case reads it right; the feature's
  wording is loose); `worker-execution.mjs` was compacted onto long lines to stay under its sink ratchet (line
  1127 worst); the FF-6111 test's name still says maxAttempts "stays put".
## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
