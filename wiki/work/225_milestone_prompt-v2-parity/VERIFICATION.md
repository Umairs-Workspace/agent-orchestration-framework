---
doc: verification
---
# 225 · A version 2 project loses nothing a version 1 project has — Verification

## Verification evidence

### 225/00 — the story's `@executable` lane, on tree `087128a` (2026-12-08, `aof:verify 225/00`)

Every scenario in the three task features is `@executable`. None is `@manual` or `@uat`, and the
story has no UI surface. Run with an isolated `AOF_GLOBAL_HOME`:
`node scripts/test-shard.mjs` over the ten suites below, and `aof test` over the same ten (record
`20261208T184847820Z-087128aa9b28-19227`, green). The shard run printed `executed 213 cases;
failures 0`. The `aof test` record parsed no cases, so the case count is the shard run's.

- **`packages/core/test/prompt-version.suite.mjs`** (21 cases): the version key, the version 2 set
  and the lifecycle texts, plus the new case that holds the version 2 `verify`, `review` and
  `continue` to 222's code review on Claude Code and OpenCode. All green, including the case
  "version 2 removes nothing, and changes only the four lifecycle commands", which was red at
  assimilation.
  `verifies → stories/00_story_prompt-v2-first-slice/tasks/00_version-key-selects-the-prompts.feature`,
  `…/tasks/01_version-2-renders-its-set.feature`, `…/tasks/02_version-2-lifecycle-texts.feature`
- **`test/golden/work-init.test.mjs`** (27 cases): green, so the golden init baselines are
  unchanged at version 1.
  `verifies → stories/00_story_prompt-v2-first-slice/tasks/00_version-key-selects-the-prompts.feature`
  ("An unversioned project renders byte-for-byte what it rendered before the key existed")
- **222's version 1 pins still hold beside the version 2 copy**:
  `packages/core/test/bundle-runtime-variants.suite.mjs` (32 cases, including the prompt audit),
  `test/loop/autonomous-shell-out-prompt.test.mjs` (42) and `test/work/story-context-contract.test.mjs`
  (45). All green.
- **The suites PR #31 touched**: `packages/core/test/agent-model-solo-inert.suite.mjs` (11),
  `test/arch/bundle/acd-bundle-membership.test.mjs` (3), `test/arch/bundle/acd-frozen-set-compiled.test.mjs`
  (6), `test/arch/testing/acd-source-directory-budget.test.mjs` (10) and
  `test/bundle/bundle-asks-unnumbered-findings.test.mjs` (16). All green.
- **Read against version 1:** the version 2 `review.md` `<loop_owned>` region, `verify.md`'s
  code review block and `continue.md`'s `AOF_LOOP_CODE_REVIEW=1` branch match version 1's words.
  The only changes are the version 2 adaptations: a build helper in place of a developer, and a
  read-only `aof-judge` per lens under orchestrated mode.

Deliberately not run: the rest of `test/arch/bundle/` (no installer or manifest change) and the
whole tree (the milestone's regression gate).

### 225/04 — the prompt-layer probe, before and after the build (2026-12-08, `aof:continue 225/03-04`)

The bundle rendered for Claude Code, Codex and OpenCode into an empty project at `{}` and at
`{ "version": "2" }`, then audited by `runPromptLayer` with the routing `resolveRoleRouting`
answers for that config. Capability findings:

| render | before (refine probe) | after (build, uncommitted over `4aa43da0`) |
|---|---|---|
| version 1 | 8: 6 on the OpenCode architect, 2 product owner | 2: the product owner's memory-recall clause in `refine`, Claude Code and OpenCode, both `warn` |
| version 2 | 9: 6 on the OpenCode architect, 3 on the build helpers' OpenCode documents | 0, with the three helpers routed as agents |

### 225/01–06 — the stories' `@executable` lanes, together (2026-12-08, `aof:verify 225`)

Every `@executable` scenario of stories 01 to 06, both fitness functions, and the arch controls the
stories edited or that pin their files, as one named run with an isolated `AOF_GLOBAL_HOME`
(28 suites): the scenario suites `bundle-compose`, `practice-render-lane`, the two practice package
suites, `work-observe-tiers`, `work-observe-attribution`, `frozen-set-compiled`,
`work-audit-prompt-layer`, `audit-command`, `prompt-version`, `config-inspect`,
`agent-model-solo-inert` and `run-spend-ingest`; the controls `acd-version-scoped-prose`,
`acd-runtime-scoped-prose`, `acd-fragment-lands-on-every-runtime`, `acd-slot-leaves-nothing-behind`,
`acd-off-renders-no-practice-prose`, `acd-observe-snapshots-append-only`,
`acd-frozen-set-covers-every-version` (since folded into `acd-frozen-set-compiled`, F-03), `acd-frozen-set-compiled`, `acd-bundle-membership`,
`acd-capability-gap-cites-a-code-span`, `acd-duplication-rule-states-its-blindness`; and
`bundle-asset-manifest-complete`, `yarn-installation`, the `work-init` golden and
`bundle-runtime-variants` (prompt audit).

- **First run, red** (record `20261208T215534825Z-b96a7039562c-30806`, tree `b96a703`): 802 cases,
  6 failures, all 225/01 task 00 cases in `packages/core/test/bundle-compose.suite.mjs`
  (`frozen-set-compile-refused` on `aof-helper-light`). F-01.
- **Fix round 1, green** (record `20261208T220102379Z-7cda4c833098-35998`, tree `7cda4c8`): the eight
  suites `aof test --failed` selected for the fix, 154 of 154 in `bundle-compose`.
  `verifies → stories/01_story_practice-prose-reaches-v2/tasks/00_a-fragment-names-its-prompt-versions.feature`

Each story's task features are covered by its scenario suite above:
`verifies → stories/01_story_practice-prose-reaches-v2/tasks/` (`bundle-compose`,
`practice-render-lane`, the practice package suites), `stories/02_story_observe-splits-by-tier/tasks/`
(`work-observe-tiers`), `stories/03_story_helpers-under-the-frozen-set/tasks/` (`frozen-set-compiled`,
FF-22502), `stories/04_story_prompt-audit-reads-helper-grants/tasks/` (`work-audit-prompt-layer`,
`audit-command`), `stories/05_story_narrowed-agent-keys-reported/tasks/` (`prompt-version`,
`config-inspect`), `stories/06_story_run-spend-counts-each-message-once/tasks/` (`run-spend-ingest`).

Deliberately not run: the whole tree (the milestone's regression gate), and the native `node:test`
files `packages/work/test/observation.test.mjs` and `packages/execution/test/runs.test.mjs`, which the
array runner does not select and no story edited.

### 225 — the pre-gate sweep (2026-12-08, `aof:verify 225`)

Before the regression gate: every `test/arch` control (574 files) plus every suite `aof test --suggest`
names for the working tree, in one `node scripts/test-shard.mjs` process with an isolated
`AOF_GLOBAL_HOME`. 5,453 cases, 12 failures. The list also carried the changed non-test files that
`--suggest` prints beside the suites (records, assets); each showed as "could not be loaded" and is not
a case.

- **225's, fixed in this run:** `test/arch/testing/acd-source-directory-budget.test.mjs` FF-11904
  (five cases) and the 138/00 case that runs it, `test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs`
  FF-12405 leg 10 (F-03); `test/arch/planning/acd-plan-restates-no-declared-path.test.mjs` FF-9603 (2)
  and its twin `96/02-00` in `test/work/story-plan-document.test.mjs` (F-04).
- **Not 225's, pool-order effects, green alone:** `198/03 00 E3` in
  `test/arch/practices/acd-design-system-practice.test.mjs` (the `DS_TOGGLE` fixture root already
  toggled by an earlier suite in the same 747-suite process; green alone and green after every suite
  225 touches) and `dispatch/02 two dispatchers racing the SAME story` in
  `test/work/lifecycle/work-dispatch-lanes.test.mjs` (a worktree race; green alone). 225 changes
  neither the template variant path nor dispatch.
- **After the fixes, green** (record `20261208T223438171Z-5e4c414ec799-99817`, tree `5e4c414`): the
  fixed controls, FF-22502 in its new home with the frozen-set suites, the observe suites, and the
  two pool-order reds alone, 14 suites.

### 225/02 task 02 `@manual` E9 — story 00's session, counted once per message (2026-12-08)

`aof work observe 225/00 --json` on this MacBook: `tokenSplit.inlineOut` 21,420, `totalOut` 21,420,
`inlineUnmeasuredRuns` 0, and the text report says "**Inline** (the session's own work, unsplit):
**21.4k** (100% of all output)". Recounted independently from transcript
`8b19308b-3c93-4df3-b9e6-4f606a0ddffd.jsonl`: 101 main-thread rows with usage sum to 82,119 output;
they hold 37 distinct message ids, 23,960 output; the 32 inside the run's `createdAt` 18:32:27.669Z to
`updatedAt` 18:38:10.955Z hold 21,420. The report counts per message, inside the run's window, as R3
and R4 require. The scenario's first figure (23,960 across 37) was the whole session; corrected (F-02).
`verifies → stories/02_story_observe-splits-by-tier/tasks/02_each-message-is-counted-once.feature` (E9)

### 225/05 task 00 `@manual` — the warning read as the operator (2026-12-08)

A scratch project on this MacBook, `.aof/aof.config.json` `{ "version": "2", "runtimes": ["claude"],
"work": { "agents": { "productOwner": "agent", "models": { "aof-architect": "opus" } } } }`,
`aof project validate` (exit 0):

```
valid: config passed validation
warnings: 2
warning: work.agents.productOwner At prompt version 2, refine no longer reads work.agents.productOwner. It is still read by add-milestone, add-story, insert-milestone, insert-story and shatter.
warning: work.agents.models.aof-architect At prompt version 2, continue and refine no longer name aof-architect. work.agents.models.aof-architect still reaches assimilate-code and migrate.
```

Each warning names its key, what version 2 took from it and what it still reaches, by command name.
A reader who knows only the config can tell that removing `productOwner` would change `shatter`.
`verifies → stories/05_story_narrowed-agent-keys-reported/tasks/00_validate-warns-a-narrowed-key.feature`

### 225/06 task 00 `@manual` E2 — story 00's session settled as a run (2026-12-08)

A scratch work item on this MacBook, a run started with session `8b19308b-…` and settled through
`settleSpendFromTranscript` over a scratch projects directory holding a copy of that transcript:

`tokens { input 74, output 23,960, cacheRead 4,234,977, cacheCreate 113,474 }`, `turns` 37,
`toolCalls` 50, `costUsd` 2.0556, `costSource` `priced`, `priceTable` `price-table-2026-08-v1`.
Not the 82,119 output / about $5.78 its rows add up to. (The build's own run of E2 recorded the same
figures; this is an independent repeat.) A settled run reads the whole transcript, with no window,
which is why it is 23,960 here and 21,420 in 02's windowed report.
`verifies → stories/06_story_run-spend-counts-each-message-once/tasks/00_settle-counts-each-message-once.feature` (E2)

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | The stories' combined run was red on six 225/01 task 00 cases in `bundle-compose.suite.mjs`: `Frozen-set member "locked-contract" cannot reach agent tool scope "aof-helper-light"`. 225/03 made every version 2 `loadBundle` merge the shipped frozen-set overlay; 01's `versionFixture` replaces the prompt overlay (`readOverlay`), which installs no helpers, but not the frozen-set one. Production is consistent (both overlays ship together, and FF-22502 holds them to each other). | defect (test fixture, cross-story) | blocker | blocker: fixed in this run, since it blocked the accept and was one line. The six red cases are the `@bug` pin, red before and green after, so no new scenario was added. Distinct from m153/F-01 and m169/F-04 (the same class, a story lane missing a suite its change reached, but a different cause). | 225/01 fixture; lesson in 225/03 R1 | fixed: `versionFixture` passes `readFrozenOverlay: () => '{ "members": [] }'`; fix round 1 green |
| F-02 | 225/02's E9 (`@manual`) expected about 23,960 inline output across 37 messages; R3 of the same story counts only messages inside the run's start and end, which gives 21,420 across 32. The build flagged it and edited neither. | contract contradiction | non-blocker | PO ruling at verify: R3 stands, and E9's figure is corrected to the window's measured value. The per-message rule E9 exists to prove holds (82,119 by row, 23,960 per message over the session). No prior finding with the same cause. | 225/02 contract; lesson in 225/02 R1 | fixed: E9 corrected in `tasks/02_each-message-is-counted-once.feature` and `EXAMPLES.md` |
| F-03 | The sweep was red on the directory budget (FF-11904, 138/00) and on FF-12405 leg 10: `test/arch/bundle/` held 25 against 24 (and 24 controls against FF-12405's ceiling of 23, which may only fall) after 03 added FF-22502's control; `test/work/lifecycle/` held 12 against 11 after 02 added `work-observe-tiers.test.mjs`; `test/arch/practices/` held 9, past the 8 its size exemption claims, after 01 added FF-22501's control. | defect (structural, three stories) | blocker | blocker: fixed in this run, by each row's own rule. FF-22502 folded into `acd-frozen-set-compiled.test.mjs`, the frozen set's control (its three cases unchanged), so `test/arch/bundle` is back to 23 controls; `test/work/lifecycle` raised 11 -> 12 with its reason, as 190/04 did, since the tiers suite sits with the two registered observe suites it extends; `test/arch/practices` given the row its outgrown exemption owes (ceiling 9). Same cause as m161/F-04, m209/F-02, m124/F-06 and m149/F-03 (a new file under a budgeted layer, met only by a tree-wide run); cited as their recurrence. | `test/arch/testing/acd-source-directory-budget.test.mjs`; 225/03 `files:`; ARCHITECTURE FF-22502 | fixed: green in record `20261208T223438171Z-5e4c414ec799-99817` |
| F-04 | FF-9603 (and `96/02-00`): 03's and 04's `PLAN.md` restated paths their `files:` declares (03 line 50, the bundle membership control; 04 lines 50 and 52, the prompt-layer gate suite and the audit command suite). | defect (record) | blocker | blocker: fixed in this run by naming each file by its role "(in `files:`)", as the ban requires. Same cause as m203/F-04, m144/F-02, m172/F-172-07, m146/F-146-02 and m127/F-19; cited as their recurrence. | 225/03, 225/04 `PLAN.md` | fixed: green in record `20261208T223438171Z-5e4c414ec799-99817` |

## Fitness functions

| id | enforced by | result | red probe |
|---|---|---|---|
| FF-22501 | `test/arch/practices/acd-version-scoped-prose.test.mjs` | green (`aof:verify 225`, 2026-12-08, record `20261208T220102379Z-7cda4c833098-35998`) | the first sentence of twin `discovery-architect-v2` appended to the version 1 `refine` source through a test-only reader (the control's own red-probe case, and repeated by hand at verify): red, "the version 1 render holds version 2 prose: "- An ADR never settles a business question." (twin discovery-architect-v2) in command:refine". The target leg's planted case (an overlay that no longer replaces `refine`) names the twins' target `command:refine`. |
| FF-22502 | `test/arch/bundle/acd-frozen-set-compiled.test.mjs`, its "arch/225 FF-22502" cases (folded from its own file at `aof:verify 225`, F-03) | green (225/03 build, 2026-12-08; again at `aof:verify 225`, record `20261208T223438171Z-5e4c414ec799-99817`) | red, by name, on both probes the control carries as cases: an overlay without `aof-helper-light` ("version 2: aof-helper-light is installed and scoped by no frozen-set member"), and `Edit` added to `aof-judge`'s grant ("version 2: aof-judge is granted Edit, outside Read, Grep, Glob") |
