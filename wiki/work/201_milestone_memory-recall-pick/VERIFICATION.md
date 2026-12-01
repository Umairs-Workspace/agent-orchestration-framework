---
doc: verification
---
# 201 · Recall hands an agent what applies — Verification

## Verification evidence

All four stories reached the Review gate built and reviewed (STATE `## Progress`). Their work was
committed as `28d07e22` before verify began; F-02's fix followed it. No scenario is tagged `@uat`.

### Milestone gate — the whole tree

- **`aof work regression-gate 201`** ran on a clean detached worktree at `28d07e22`, with
  `node_modules` relinked rather than installed and `AOF_GLOBAL_HOME` isolated. Wall time 75.8 min,
  14,967 of 15,077 cases, 8 workers. Result **red**: 64 cases in 43 files (`REGRESSION.md` row 1).
- **Attribution.** Every one of the 43 files was re-run alone in two clean copies of the same
  kind, one at the parent `2a732182` and one at `28d07e22`. 58 cases are red at both. One case was
  red at `28d07e22` only: FF-11901, which is F-02. One case is red at both but worse at `28d07e22`:
  FF-16004, 761 modules against 760 (F-03). Every other common red has the same message apart from
  temp names and timings. Seven gate reds were green when their file ran alone (pool contention).
  Three `work-ui-fleet-origin/01` cases were red alone and green in the pool, at both commits.
- **The accept's gate, 2026-12-01.** `aof work regression-gate 201` ran again at `196ac09d` (HEAD,
  everything since `28d07e22` included), in a clean detached worktree with cloned `node_modules` and
  an isolated `AOF_GLOBAL_HOME`: all scope, sharded, 76.2 min. Result **red** on seven cases in four
  controls (`REGRESSION.md` row 2). Each control's file was re-run alone in the same worktree, and
  each failed with a message naming story 215's work (`aef03dec`), which landed after 213's green
  gate at `ba4e7ce4` that morning:
  - 15/ADR-005 ×3, `test/arch/work/acd-work-command-route-coverage.test.mjs`: "registered command
    work:auto-approve has a served /api/work/auto-approve route".
  - 131/08 task 00, `test/notify/notify-messaging.test.mjs`: the command composition ceiling,
    63 against 62 (215's command module).
  - FF-5905 ×2, `test/arch/audit/acd-controls-never-execute.test.mjs`: its pinned
    `createWorkDoctor({ … })` call no longer matches, after 215 added a doctor lane.
  - The silent-catch baseline, `test/arch/audit/acd-no-new-silent-catch.test.mjs`:
    `packages/execution/src/claude-trust.mjs: 1 silent catch site(s), baseline 0` (added in
    `aef03dec`).
  No red names a 201 file, and 201's code is unchanged since `1bb4f84d`. 201's own suites
  (`recall-replay`, the model process, the picker) passed, apart from one pooled-load timing case
  logged as not isolated (201/01 task 01 E5), which passed its isolated retry.
- **215's reds fixed, 2026-12-01** (`004d3416`): `auto-approve` joins the route control's CLI-only
  carve-out, 131/08's pin moves to 63 with the budget row, FF-5905's pinned doctor port names the
  auto-approve lane, and `claude-trust.mjs`'s `commondir` read reports a coded degrade instead of
  swallowing every error. A sweep of every `test/arch` control plus 215's own suites and the
  claude-trust readers then ran green: 573 suites (test record `20261201T103531330Z-ed868a274371-40779`).
- **Gate 3, 2026-12-01**, at `e2f58eaa` (the fixes plus this verify's run record), run in the main
  checkout so the operator's recorded `201 G3` answer could be read: **not-finished** after 212.6 min,
  with no failing case (`REGRESSION.md` row 3). The host ran at load averages up to 37 (macOS
  `ReportCrash` and `syspolicyd`), so units met their time limits, and 291 files never ran. A resume
  was not possible: the record is keyed on the working tree as the run ended, and another session's
  uncommitted chore-216 edits were in it by then.
- **The 291 unrun files**, run in the clean worktree at `e2f58eaa` with `node scripts/test-sharded.mjs
  --files <the row's not-finished list> --no-lanes` and an isolated `AOF_GLOBAL_HOME`: 3,690 of 3,690
  cases in 8.5 min. One red, `mesh-ui-cli-face/02 … --port binds the chosen free port`, timed out
  its fixed 15 s launch window in the pool and alone at load; re-run alone at load 6 it passed 3/3.
  Every other case passed, or passed alone (`167/00`, four 201/01 timing cases). So every case in
  the tree passed at `e2f58eaa`, across the two runs, and the accept records that as its override
  reason.
- **After F-02's fix**, `test/arch/audit/acd-purity-is-external.test.mjs` (12 cases),
  `acd-recall-pick-is-injected.test.mjs` (3) and `acd-recall-pick-single-home.test.mjs` (2) are
  green in the clean copy.

### 201/01 — task 04, on a real node

- **E3, in a terminal.** Took a listing of `~/.claude/projects`, then ran
  `aof memory recall 'worktree node_modules junction' --kind near-miss --block`. It exited 0 in
  5.6 s with 5 record lines and an empty stderr, and `~/.claude/projects` held no new directory
  afterwards. The same recall under a config with `memory.recall.pick.enabled: false` returned a
  different fifth line (m178/R1 instead of m143/03/R1), so the block was picked by the model and
  was not the lexical top 5. `aof memory status` reads `recall: pick haiku, 20 s (default) · claude
  resolves`.
  `verifies → stories/01_story_the-pick-is-a-model-call-a-project-can-see-and-set/tasks/04_on-a-real-node-the-block-is-picked.feature`
- **The daemons' environment.** Ran the same recall under `env -i` with the LaunchAgent plist's
  `PATH`, plus `HOME`, `USER` and `LOGNAME`, as the deploy rules prescribe. `aof` and `claude`
  resolved (`~/.local/bin/claude`). Exit 0, the same picked block, and an empty stderr.
  `verifies → stories/01_story_the-pick-is-a-model-call-a-project-can-see-and-set/tasks/04_on-a-real-node-the-block-is-picked.feature`

### 201/02 — task 03, the untouched edges

- **E9.** `git diff 2a732182 28d07e22` over the 18 continue, verify and shatter files (the bundle
  sources in `packages/core/assets/commands/`, the `.claude`, `.opencode` and `.agents/skills`
  renders, and the Hyperagent shatter skill) is empty. Every hunk in
  `packages/core/assets/variants/codex/workflow.md` falls inside the `# refine` section (lines
  3826–4212) or the `# retrospective` section (4391–4541). None is in `# continue`, `# verify` or
  the shatter contract.
  `verifies → stories/02_story_every-recall-leaves-a-record-and-the-po-asks-by-title/tasks/03_the-untouched-edges-render-as-they-did.feature`

### 201/03 — task 03, this project's ledgers

- **E12.** `node scripts/memory-recall-replay.mjs --sample 40 --seed 177` ran from the project root
  on 2026-11-18 (07:59–08:06Z) against the real `claude`, with the pick at haiku and the judge at
  opus. It replayed 40 of the 327 recorded recalls and exited 0 with `direction: holds`. Degraded:
  0. Ungraded: 0. The report's overall row:

  | edge | graded | ungraded | lexical strong | shipped strong | lexical relevant | shipped relevant | lexical noise | shipped noise | lexical strong hit | shipped strong hit |
  |---|---|---|---|---|---|---|---|---|---|---|
  | overall | 40 | 0 | 1.95 | 2.15 | 3.25 | 3.27 | 1.75 | 0.38 | 40/40 | 39/40 |

  The shipped block showed 3.65 records per recall against the lexical block's 5.00. The one
  recall that lost its strong hit is F-01.
  `verifies → stories/03_story_the-recorded-recalls-replay-against-the-shipped-block/tasks/03_on-this-projects-ledgers-the-direction-holds.feature`

### Live data since the ship (2026-11-30)

The milestone waited twelve days between its evidence above and its accept. The pick was in use
across the fleet in that time, so the accept reads that use first.

- **The recall ledgers of five repos** (this one, ai-workforce-platform, project-sijil,
  property-intelligence-platform, voice-vox-company-portal): about 1,000 recalls recorded after
  2026-11-18 against about 1,250 before. On `verify-finding`, the busiest block edge, the records an
  agent marked irrelevant fell in every repo that has a before: 4.16 → 1.83 per recall
  (company-portal), 3.81 → 1.98 (property-intelligence), 4.42 → 3.09 (sijil), 3.98 → 3.22 (aof),
  with records marked honoured or departed level or higher in three of the four. On
  `continue-developer` the irrelevant share fell in three of four (47 → 34%, 44 → 33%, 42 → 28%;
  sijil flat). `refine-po`, empty on 22/24, 15/15, 13/14 and 33/38 recalls before 201/02, now returns
  records on most. The verdicts are the recalling agents' own and the index grew over the window, so
  these read as a direction.
- **Two judged replays on other projects' ledgers.** `node scripts/memory-recall-replay.mjs
  --sample 30 --seed 201 --edge continue-developer`, run from project-sijil and from
  voice-vox-company-portal, with the pick at haiku and the judge at opus. Both exited 0 with
  `direction: holds`: noise 1.90 → 0.60 and 1.40 → 0.23 per recall, strong records 1.07 → 1.47 and
  1.90 → 2.37, strong hit 21/24 → 24/24 and 29/29 → 29/29, no shipped block empty, none degraded.
  `verifies → stories/03_story_the-recorded-recalls-replay-against-the-shipped-block/tasks/03_on-this-projects-ledgers-the-direction-holds.feature`
- **Empty blocks.** project-sijil recorded 41 of 59 `continue-developer` blocks empty after the ship.
  Re-asked through the live pick, 39 of the 41 return records today. Empty rows were as common
  before 201 (41 of 92), so they are not a pick regression, but no recorded empty block can be
  audited (F-06).
- **Degrades.** Session transcripts since 2026-11-18: Claude Code sessions announced a degrade on
  about 2% of block recalls, each one an agent whose own `PATH` did not resolve `claude` (the
  announced fallback, working as designed). Codex sessions announced `pick-failed` on every block
  recall whose output was captured, and all 60 ran under Codex's `workspace-write` sandbox with
  `network_access: false` (F-04, F-05).

## Fitness functions

Each probe was planted in the real source of a clean copy at `28d07e22`, run against the control,
then restored. Every control was green before its probe.

| id | enforced by | result | red probe |
|---|---|---|---|
| FF-20101 | `test/arch/memory/acd-recall-pick-single-home.test.mjs` | GREEN (after F-02's fix) | Added `import { buildPickRequest } from "./recall-pick.mjs";` to `local-retrieval.mjs`. Two cases red: "packages/knowledge/src/memory/local-retrieval.mjs imports the recall-pick leaf: no ranker, port or backend may know the pick (ADR-002 §2)", plus the same import named as one only the seam, its door and core's binding may make (ADR-002 §1, ADR-004 §4). |
| FF-20102 | `test/arch/memory/acd-recall-pick-is-injected.test.mjs` | GREEN (after F-02's fix) | Added `import { spawn } from "node:child_process";` to `recall-pick.mjs`: "packages/knowledge/src/memory/recall-pick.mjs imports node:child_process: knowledge starts no process for the pick (ADR-002 §3)". Re-probed after F-02's fix moved the detector onto the shared extractor: the same message. |
| FF-20103 | `test/arch/memory/acd-recall-pick-launch.test.mjs` | GREEN | Put `"--bare"` before `"--tools"` in `model-ask.mjs`'s argv. Two cases red, one reading "no --bare, no bypass and no system-prompt flag among the flags: [\"--output-format\",\"--bare\",\"--tools\",…]". |
| FF-20104 | `test/arch/memory/acd-memory-config-one-reader.test.mjs` | GREEN | Appended `export const probePick = (config) => config.memory.recall.pick;` to core's `project-show.mjs` binding: "only packages/knowledge/src/memory-config.mjs reads corpora/sources/graphify/backends/graph/recall off a memory object", naming `project-show.mjs` line 98. |
| FF-20105 | `test/arch/memory/acd-memory-node-schema.test.mjs` | GREEN | Added a `probe` string property under the schema's `memory.recall.pick`: "recall.pick's property names are not the reader's keys" and "the reader refuses the schema's key probe". |
| FF-20106 | `test/arch/memory/acd-learning-edge-reaches-every-cut.test.mjs` | GREEN | Deleted the evidence recall's `aof memory record-recall` line from `packages/core/assets/commands/retrospective.md`. Nine cases red, among them "retrospective-evidence's capture protocol is whole in packages/core/assets/commands/retrospective.md" and the manifest-hash leg for `.claude/commands/aof/retrospective.md`. |

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | In the E12 replay, recall 15 (continue-developer, "memory record field index version bump frontmatter origin resolve path") lost its strong hit. The pick dropped `05/lesson/R4`, the only record the judge graded 2, and handed over `23/lesson/R3` and `41/lesson/R4`, both graded 0, in its place. The shipped block held a strong record in 39 of 40 recalls, against 40 of 40 for the lexical block. The direction still holds: strong records per recall rose from 1.95 to 2.15. | enhancement | low | Non-blocker: one recall in 40, and the milestone's claim is a direction, not a per-recall guarantee. Input for the next change to the pick's instruction, measured by the same replay. Recall found no prior occurrence (m128/F-128-G and m72/F-72-AR are other causes), so this is a distinct incident. | product-owner (backlog) | open |
| F-02 | The whole-tree gate at `28d07e22` showed FF-11901 red on 201's own controls. `acd-recall-pick-is-injected.test.mjs:35` and `acd-recall-pick-single-home.test.mjs:124` each spelled their own import-specifier regex, instead of reading `importSpecifiers` from `test/support/module-family.mjs`. No story lane selects FF-11901. | defect | medium | Blocker, fixed at verify. Test-only: both controls now read the shared extractor. FF-11901 and both controls are green, and FF-20102's red probe fires with the same message. Prior occurrence: m138/F-13, the same cause and evidence, also fixed at its door. | aof:verify | fixed |
| F-03 | FF-16004: `aof work find 160` evaluates 761 modules against a ceiling of 759. The control is already red at the parent `2a732182`, at 760. 201's +1 is `packages/knowledge/src/memory/recall-pick.mjs`, which core's memory binding imports statically, so it is on every CLI path. `model-ask.mjs` is already deferred. | defect | low | Non-blocker: the control was red before 201, and deferring the leaf would leave it red at 760. The discharge is the FF-16004 owner's: find the parent's +1, then defer, or raise the ceiling with a reason for each module, as m172/F-172-04 did. Prior occurrences of the class: m172/F-172-04 and m165/F-01. | product-owner (backlog) | open |
| F-04 | Inside Codex's sandbox a pick can never succeed. Reproduced with the VS Code extension's own `codex sandbox -P :workspace --log-denials` around the pick's exact `claude` launch: seatbelt denies `com.apple.SecurityServer` and `com.apple.securityd.xpc` (the login keychain that holds `claude`'s sign-in) and outbound network, so `claude` answers `"Not logged in · Please run /login"` and exits 1 in about 0.9 s. Every Codex session since the ship ran sandboxed, so a Codex agent's block is the lexical one unless the operator lets that command out of the sandbox. The sandbox marks itself: `CODEX_SANDBOX=seatbelt`, `CODEX_SANDBOX_NETWORK_DISABLED=1`. | defect | medium | Non-blocker: the pick fails soft exactly as ADR-003 designed, the block keeps its records, and ADR-004 §7 flagged the Codex case at refine. The fix is to skip the pick in that sandbox under its own announced code. Related prior occurrence of the mechanism, not the incident: m175/F-09, where a `claude` without `USER` could not find its keychain entry and read as logged out. | chore `recall-pick-follow-ups` (backlog) | open |
| F-05 | The pick's degrade line drops its reason. `claude` writes a failed result as the JSON document on stdout (`"is_error": true, "result": "Not logged in · Please run /login"`) and leaves stderr empty, and `packages/execution/src/model-ask.mjs` reads only stderr on a non-zero exit, so the reason becomes `exit code 1`; core's memory binding then drops even that, and the agent reads only `pick unavailable (pick-failed)`. F-04 took a sandbox repro to diagnose for this reason. | defect | low | Non-blocker: the fallback block is correct, and only the diagnosis is lost. No prior occurrence: m175/F-09 shares the message and not the cause. | chore `recall-pick-follow-ups` (backlog) | open |
| F-06 | A recall row cannot say whether its block was picked, degraded to the lexical top 5, or picked empty, nor how many records were shortlisted (ADR-006 §1 kept 153's row shape). So a recorded empty block cannot be audited, and F-04's degraded Codex recalls are counted as picked ones in every ledger measure of the pick. | enhancement | low | Non-blocker: the milestone's claim is checked by the replay, which builds both blocks itself. Amends ADR-006 §1, so it is the chore's to carry with a dated amendment. It extends F-01: a per-recall loss like F-01's is exactly what the ledger cannot show. | chore `recall-pick-follow-ups` (backlog) | open |

## Accept decision

**201 · accepted 2026-12-01 on a recorded gate override.** All four stories are done, each built and
reviewed in one attempt, with their `@manual` evidence above and no `@uat` scenario. No blocker
finding is open: F-01 and F-03 are in the backlog, and F-04 to F-06 are routed to chore
`recall-pick-follow-ups`. `aof work validate 201` passes, and `aof work doctor 201` reports no
`control-unresolved` at either severity. The whole-tree gate has no green row of its own, because
gate 3 ran out of time on an overloaded host (it did not fail). Every case in the tree passed at
`e2f58eaa`, between gate 3 and the clean-worktree run of the 291 files it left. That is the
override's reason, written to `REGRESSION.md` by the status verb.
