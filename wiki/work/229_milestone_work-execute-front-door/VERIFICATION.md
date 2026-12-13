---
doc: verification
---
# 229 · aof work start assesses the work and runs the plan it chose — Verification

## Fitness functions

| id | enforced by | result | red probe |
|---|---|---|---|
| FF-22901 | `test/arch/loop/acd-plan-vocabulary-one-home.test.mjs` | green (3 legs) | `export const PROBE_STEPS = ["refine", "build", "code-review", "verify"];` appended to `packages/work/src/counters.mjs`. Leg 3 failed: `import the step names from @aof/contracts/work-plan instead`. |
| FF-22902 | `test/arch/work/acd-plan-written-only-by-assess.test.mjs` | green (3 legs) | `// probe: writeFile(path.join(dir, "plan.json"), text)` appended to `packages/work/src/counters.mjs`. Leg 1 failed: `a plan is written through @aof/work/plan-store, never beside it`. |
| FF-22903 | `test/arch/loop/acd-loop-reads-the-plan.test.mjs` | green (4 legs) | `const PROBE_PHASES = { refine: "refine", build: "build", verify: "verify" };` appended to `packages/execution/src/runtime-selection.mjs`. Leg 2 failed: `packages/execution/src/runtime-selection.mjs writes no copy of its own`. |
| FF-22904 | `test/arch/work/acd-accept-runs-the-plan-gate.test.mjs` | green (5 legs) | `export const PROBE_CODE = "plan-step-missing";` appended to `packages/work/src/counters.mjs`. Leg 1 failed: `exactly one source module spells "plan-step-missing"`. |
| FF-22905 | `test/arch/loop/acd-lifecycle-verbs-own-stop-and-resume.test.mjs` | green (3 legs) | `export const PROBE = { id: "work:resume" };` appended to `packages/work/src/counters.mjs`. Leg 3 failed (`Expected values to be strictly deep-equal`, the module listed as declaring `work:resume`). |
| FF-22906 | `test/arch/loop/acd-legacy-run-values-one-home.test.mjs` | green (5 legs) | `export const probeIsOld = (run) => run.phase === "continue";` appended to `packages/work/src/counters.mjs`. Leg 3 failed: `translate a recorded phase through packages/contracts/src/legacy-run-values.mjs; these lines quote the old word: packages/work/src/counters.mjs:254`. |
| FF-22907 | `test/arch/work/acd-renamed-commands-gone.test.mjs` | green (4 legs) | `export const PROBE_HINT = "run aof:autonomous next";` appended to `packages/work/src/counters.mjs`. Leg 3 failed: `a renamed command is spelled by its new name everywhere a person reads it`. |

Probes taken 2026-12-13 on a scratch copy of the working tree at `f4b41d72` plus 229/07's uncommitted change,
one mutation at a time, each reverted before the next. The seven files ran 27 cases green on the unmutated copy
first. FF-22905's legs 1 and 2 and FF-22903's leg 4 read the registered commands and the engine through the
package imports, which a copy's text edit does not reach; each probe above names the leg it reddened.

## Verification evidence

### `@executable` scenarios and fitness functions

Every 229 scenario is `@executable`; no story holds a `@manual` or `@uat` scenario, and 229 has no UI surface.
One named run, `aof test … --reason "229 verify: …"` with an isolated `AOF_GLOBAL_HOME`, on `f4b41d72` plus
229/07's uncommitted change (record `.git/aof/test-records/20261213T103359802Z-e77b004ea631-65047.json`, tree
`e77b004`): 36 suites, green, exit 0. They are each story's own suites (`test/work/plan/` for 00, 03 and 04's
range assessment; `test/diagrams/plan-diagram-command.test.mjs` and 01's cases in `work-assess.test.mjs`;
`test/loop/plan/` for 02, 04, 05, 06, 07 and 08), the seven FF-229xx controls, and the bundle, golden, update and
census suites 229/06 and 229/07's renames touch.
verifies → every `tasks/*.feature` under `stories/`

`aof work validate 229`: PASS. `aof work doctor 229`: no error, and no `control-unresolved` at either severity.

### Live: `aof work start` over a range, on a real runtime

The 229/04 and 229/05 build notes left "a live range start" and "the live behaviour of the range's lanes" to
verify, because their suites run the range through stand-ins (`spawnLoop`, `work:dispatch` and the lane commit
are faked). Procedure: a throwaway git project with two chores, `02` depending on `01`, each a one-line
Definition of Done; `aof work init`, an isolated `AOF_GLOBAL_HOME`, then
`aof work start 01-02 --model haiku --no-repair`.

- `aof work start 01-02 --dry-run` printed `01 (item)`, `02 (item) after 01 — 02 depends on 01`. PASS.
- The real start assessed both chores, opened a dispatch lane for `01` and ran its loop there. The build session
  finished its work (`greeting.txt` written, the checklist ticked, the chore moved on) and printed
  `AOF_DIRECTIVE_COMPLETE`. The lane's loop child was then killed 59 s after it started: its exit diagnostics
  hold the `start` line and nothing else, not even the 60 s `alive` tick. The range committed the lane and merged
  it home anyway, carrying a build run record still `running`, and printed
  `01-02 — range halted on item-not-finished at 01.` Twice, at 10:38 and 10:46 UTC, identically. FAIL: F-01.
- The same chore, assessed and looped in the primary checkout with `aof work loop 01 --model haiku --no-repair`,
  ran build, the gate and verify, and accepted it (`01 — loop done.`, both runs `done`). The same child argv run
  by hand in a dispatch lane (`work loop 01 --quiet --model haiku --no-repair`, no spawn bound) was still running
  verify after 4 minutes. So the plan's loop is sound, and the range's spawn of it is not. (That hand-run's
  verify session accepted the chore at 10:45 but ended its turn with the completion marker inside a sentence,
  so its driver waited on its start-to-close bound; it was stopped at 15 minutes. A Haiku session's slip, not
  counted as a finding: the same model printed the marker correctly in the range's build.)
verifies → `stories/04_story_aof-work-start-runs-the-plan/tasks/01_a-range-plan-follows-the-coupling.feature`
(the parallel-members scenario, whose stand-in runtime could not reach the spawn's bound)

### The fix of 229/04 (F-01, F-02) and the sweep that followed it

- `test/loop/plan/work-start.test.mjs` gained four `@bug` cases (the fuse's sizing; the lane runner's bound and its
  refusal to merge a lane cut off or ended in an error; a member's own halt and remedy in the range's answer and
  line; the spawns' bounds and the lane read on resume): 35 cases, green.
  verifies → `stories/04_story_aof-work-start-runs-the-plan/tasks/00_start-runs-an-item.feature`,
  `stories/04_story_aof-work-start-runs-the-plan/tasks/01_a-range-plan-follows-the-coupling.feature`
- A read-only judge reviewed the first version (structural and craft): no Blocker, four Importants, five Nits;
  all were fixed before 229/04 returned to review (STATE, 2026-12-13).
- Every `test/arch` control (568 files) and the plan, stop/resume, range, census and golden suites, run by file
  with `scripts/test-shard.mjs` in batches, each with its own `AOF_GLOBAL_HOME`: green after F-10's fixes, but
  for `test/loop/loop-command-stops.test.mjs`, whose one slow row is F-09 (green in 228's gate).
- Live, on the same throwaway two-chore project, now with Sonnet for verify (Haiku had twice put its completion
  marker inside a sentence): `aof work start 01-02` printed `01-02 — range done.`, both chores `done`,
  `greeting.txt` `hello` then `world`, 02 run after 01, each in its own lane, both merged and removed. Member 01's
  loop ran 16 min 50 s and 02's 1 min 44 s, each far past the old one-minute kill. A run stopped part way merged
  nothing home and kept its lane.

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | A range member's loop is killed at one minute. The core start binding's `spawnLoop` and the judgement child (`work drive assess`) call `spawnStartChild` with no `deadlineMs`, so `runBounded`'s `DEFAULT_DEADLINE_MS` (60 s) applies to a whole member loop: build, review and verify. `createLaneItemRunner` then commits and merges the timed-out lane home, with a run record still `running`, before it reports the timeout. Measured live twice (above). | Code | Blocker | The stand-in tests never reach the bound. Same cause as m129/F-16, a lane drive that inherited the same default, closed then at its own call site; distinct incident at a new call site. A member loop can park on an approval ask, so its bound is a design choice for the build: per drive, as the wave's lanes already are, or a fuse sized from the plan. | 229/04 (verify, at the operator's request) | Fixed at verify. `@bug @finding-F-01` scenarios on 229/04 tasks 00 and 01; 229/04 went back to `in-progress` and returned to `in-review`. A member's loop gets a fuse sized from its plan; a lane whose loop ends any way but a clean exit is not merged home, and a resume reads the lane's runs; the judgement child has a drive's bound. ADR-005 §4 amended. |
| F-02 | A member loop that halts on its own inside a lane (a trust prompt, a refused approval, a cap) exits 0, and `createLaneItemRunner` reads only the spawn's outcome, never the child's document. The range then reports `item-not-finished` with no stop and no remedy. In the primary-checkout path the same halt reaches `--json` under `loop`. | Code | Major | Found reading F-01's code path; no prior finding matched. Fixed in the same seam as F-01. | 229/04 (verify, at the operator's request) | Fixed at verify. `@bug @finding-F-02` scenario on 229/04 task 01: the member's loop writes its final act, remedy included, to the file `AOF_LOOP_RESULT_FILE` names, and the range's line prints the member's stop and remedy. |
| F-03 | A run re-reads each item's steps and budgets from `plan.json` at every decision; only the session choices are pinned on the declaration. 229/02's feature narrative and EXAMPLES Q2 say "pinned for the run". | Contract | Non-blocker | Recorded at 229/02's review close and routed as an operator story. No prior finding matched. | Backlog (operator's story) | Deferred |
| F-04 | In a milestone or a range, the first plan in stream order that gives a step a model sets it for every item's session of that phase, because ADR-003 §4 records overrides on the declaration's one `execution` table. | ADR | Non-blocker | Needs an operator ruling to amend ADR-003 §4 and an execution shape per item. No prior finding matched. | Backlog (operator's ruling) | Deferred |
| F-05 | The range's lane close (`createLaneItemRunner`) is a second, thinner copy of the wave's lane lifecycle, with no resume reconcile. A no-ref `aof work stop` during a CLI range answers "nothing to stop", and `aof work resume <range>` cannot tell a running range from a halted one, because members' runs live in their lanes until merged. | Code | Non-blocker | Recorded at 229/04 and 229/05 and routed as one operator story. F-01's fix touches the same seam and should not widen into it. No prior finding matched. | Backlog (operator's story) | Deferred |
| F-06 | A plan's `security-review` step carries a model, effort and runtime, but its session takes the review phase's choices: `PLAN_STEP_PHASES` gives the step no phase of its own. | Contract | Non-blocker | Recorded at 229/08 and routed as an operator story. No prior finding matched. | Backlog (operator's story) | Deferred |
| F-07 | The loop prints `Accepted milestone 01.` for a chore it verified done (`commands/loop.mjs:961-966` treats every all-digit ref as a milestone). Before 229/02 a chore never reached the loop's verify. | Copy | Low | Seen live. The driven rows carry no item type, so the fix threads it through every `drivenRow` site. No prior finding matched. | Backlog | Deferred |
| F-08 | `README.md`'s `aof work loop` line still documented `--stop`, `--resume` and `--resume --reclaim`, which 229/05 removed. | Docs | Low | No control reads the README's switch text. | 229 (verify) | Fixed at verify: the line names `aof work stop` and `aof work resume [--reclaim]`. |
| F-09 | The pre-gate sweep, one `aof test … --reason` over 777 named suites (every `test/arch` control and each suite naming the renamed verbs), stopped making progress after about 20 minutes: the `test-shard.mjs` process sat at 0% CPU with no child for over 5 minutes, holding three kqueues and three directory handles open, and its log stayed empty. It was stopped (exit 143), so the sweep has no verdict. | Tests | Non-blocker | Second occurrence of m228/F-07. Cause found: `test/loop/loop-command-stops.test.mjs` "131/03 task06 — the next invocation reports a loop that died…", row "waiting on a human". Its ask wait reads the open ask as answered, so the resume re-drives the run's session through the real session driver, which the fixture never ends; the drive waits its 30-minute start-to-close bound (three pending timers traced to `session-driver.mjs`'s heartbeat and deadline). The same at 228's accept commit `6252b84c` and at HEAD before 229/07. A suite run in one shard stalls on it; the sharded gate absorbs it inside a unit. | Backlog | Deferred: give that row an ask that stays open and parks, so it ends at once. |
| F-10 | The run of every `test/arch` control over the fix's reach was red on 17 cases in code 229's earlier stories wrote, which no story lane had selected: `test/loop/plan/`'s index was reached only through `test/loop/index.mjs`, so the registry missed it (FF-11906, and the runtime-boundary census); 229/08's benchmark and approval read the primary checkout inside the ladder (FF-12905); 229/05's `stop.mjs` read `.archived` itself (FF-12706); 229/04's `range-plan.mjs` held its own record-doc map (FF-16801) and a silent `.catch` (m42-item-3); 229/00's `assess.mjs` held its own ADR id pattern (FF-6604) and its own walk of a milestone's stories (FF-12701), and parsed `.number` unlisted (FF-12702); `work-plan.mjs` spelled the token `intake` (FF-12704); 229/07's control narrowed a walk with no non-vacuity leg (FF-11902), its `files:` and 230/06's missed renders (FF-7106); and three controls pinned facts 229 changed: the projection's import set (FF-7801), `work.loop.maxAttempts`'s authority (FF-6902) and the printer ceiling 229/08 raised to 12 (128/01). | Code and controls | Blocker (gate) | The class of m201's and m228's pre-gate reds: repo-wide controls no story lane selects. No prior finding with this cause and evidence. | 229 (verify) | Fixed at verify: each code site moved onto its one home (the registry, the ladder's handed path, `isLiveStreamRow`, `recordDoc`, `headingCaptureRe`, `listItems`, `INITIAL_PLAN_STAGE`); each control amended with its reason where 229 changed the fact it pins; the runtime audit re-stamped. |
| F-11 | The regression gate at `b965b1ff` (49.2 min, sharded) was red on four cases: `asset-base-seam/01` read `bundle/commands/autonomous.md`, which 229/07 deleted; `work-store/208-01` drew the `loop` diagram subject 229/01 retired; `loop-ready/01`'s fixture set `work.autonomous.maxAttempts`, which 229/07 renamed; and 131/01's run-store control read the fuse's `asks` parameter in `commands/start.mjs` as a run record's reserved key. | Tests and code | Blocker (gate) | 229's own, outside every story lane and the arch sweep: three fixtures still spelled what 07 and 01 retired, and one name collided with a reserved key. No prior finding with this cause and evidence. | 229 (verify) | Fixed at `b4dbca99`: the parameter is `waitsOnAsks`, the three fixtures name what exists. The four suites plus `work-start`, `run-store-record` and `acd-stream-reindex-cascade` ran green by file: 109 cases. Not re-run as a gate, under the operator's standing rule. |

Health items recorded at the builds and not yet ledgered are now TECH_DEBT items 95 (the approval answer is
read by two private rules) and 96 (the review lenses are composed at four sites). TECH_DEBT item 92 was
re-measured as 229/05 asked: `commands/loop.mjs` is 2,374 lines, against 2,376 at 228's accept.

## Regression gate

One run, `aof work regression-gate 229` in a clean detached worktree of `b965b1ff` with cloned `node_modules`
and an isolated `AOF_GLOBAL_HOME`: red on four cases in 49.2 min (REGRESSION.md, F-11). Its two `not isolated`
rows do not fail it: 201/03's judge timeout under load, a known flake, and `acd-stream-reindex-cascade`, which ran
its four cases green alone. The slowest file was `loop-command-stops.test.mjs` at 2,446 s summed, F-09's slow
row. The four reds were fixed at `b4dbca99` and are green by file, and the milestone's `done` carries a
`--gate-override` citing this run and that commit.

## Accept decision

- **Accepted 2026-12-13:** 229/00, 229/01, 229/02, 229/03 and 229/08. Each passed its `@executable` scenarios and
  the fitness functions above, `aof work validate 229` passes, `aof work doctor 229` reports no unresolved
  control, and no blocker finding is open against them. None owes a code review or a plan step, and none holds
  `@uat` work. Each carries its OUTCOME.md and RETROSPECTIVE.md.
- **Declined, returned to development:** 229/04, on F-01 (blocker) and F-02. Its tasks 00 and 01 carry the new
  `@bug` scenarios and are unticked; `aof work status 229/04 in-progress --if-applicable` moved it from
  `in-review`. Next: `aof:build 229/04`.
- **Left in review behind 229/04:** 229/05 (depends on 04), 229/06 (on 04 and 05) and 229/07 (on 06). Their own
  suites and controls are green in the run above; they are not accepted ahead of the story they depend on,
  whose fix touches the start binding and the range runner they build on. 229/07's change is still uncommitted.
- **The milestone stays open.** No regression gate was run: it answers only the milestone's own `done`, which
  waits on 229/04 to 229/07.
- **Milestone accepted 2026-12-13, on the operator's standing rule:** every story is done, `aof work validate 229`
  passes, no blocker finding is open, and the gate's four reds are fixed and green by file (F-11), so `done`
  carries `--gate-override` rather than a second gate run.
- **Accepted 2026-12-13, on the second pass (`aof:verify 229` after the inline fix):** 229/04, 229/05, 229/06 and
  229/07. 229/04 passed its `@bug` scenarios and the live range; 05 to 07 passed their suites and controls, and
  each depends only on stories now done. None owes a code review or a plan step, and none holds `@uat` work.
  Each carries its OUTCOME.md and RETROSPECTIVE.md.
