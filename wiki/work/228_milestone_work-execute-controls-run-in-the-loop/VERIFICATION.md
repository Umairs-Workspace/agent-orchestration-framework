---
doc: verification
---
# 228 · The controls aof already built run inside the loop — Verification

## Fitness functions

| id | enforced by | result | red probe |
|---|---|---|---|
| FF-22801 | `test/arch/work/acd-in-review-runs-the-ratchet.test.mjs` | green (3 legs) | In the status verb's move, `await admitThroughRatchet(item, input, ctx, toStatus)` replaced with `null` (`packages/work/src/commands/item-status.mjs:681`). Leg 1 failed: `AssertionError [ERR_ASSERTION]: Missing expected rejection: in-progress → in-review`. |
| FF-22802 | `test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs` | green (3 legs) | The sign-off reader's call on a story's move to `done` replaced with `null` (`item-status.mjs:732`). Leg 2 failed: `AssertionError [ERR_ASSERTION]: expected a refusal`. |
| FF-22803 | `test/arch/run/acd-run-reclaim-stale-only.test.mjs` (the five FF-22803 legs) | green | The stale scan's ask exemption made unconditional again: `if (item.status !== "done" && openLastAsk(run.asks) != null)` became `if (openLastAsk(run.asks) != null)` (`packages/execution/src/runs.mjs`). Two legs failed: `a run parked 3 days on an item whose status is done is a reclaim candidate` and `the exemption reads \`item.status !== "done"\` before it skips`. |
| FF-22804 | `test/arch/loop/acd-phase-loop-ids-one-home.test.mjs` | green (3 legs) | `export const SECOND_BUILD_ID = "loop:build-to-green";` appended to `packages/work-loop/src/commands/loop.mjs`. Leg 3 failed: `packages/work-loop/src/commands/loop.mjs spells loop:build-to-green: read it from packages/work-loop/src/phase-loops.mjs`. |
| FF-22805 | `test/arch/work/acd-controls-family-renamed.test.mjs` | green (4 legs) | The `controls map` descriptor's route changed to `["work", "loops", "graph"]` (`packages/work-graph/src/commands/controls-map.mjs:116`). Leg 1 failed: `no descriptor carries a retired route`; leg 3 failed: `controls --help lists map`. |

Probes taken 2026-12-11 on a separate clone of `b3dbac3c`, one mutation at a time, each reverted with
`git checkout` before the next. Every control is green on the unmutated tree in the pre-gate sweep below.

## Verification evidence

### `@executable` and fitness functions: the pre-gate sweep

All 561 `test/arch` controls, the CLI usage-text suites (05 renamed the verbs) and the suites STATE listed as
red, 591 files, run by file with `node scripts/test-shard.mjs` in four chunks on `b3dbac3c`, each with its own
isolated `AOF_GLOBAL_HOME`: 3,335 cases, 12 failures. (The first attempt, one `aof test … --reason` over the
same 591 files, sat idle with no child process for 17 minutes after its shard finished and printed nothing;
it was stopped. See F-07.)

Every one of the 12 is red since 227's green gate (`bb3fabe7`), so none is pre-existing to this milestone's
gate. Each was fixed at verify (F-08 to F-10), and the 12 suites plus the 29 suites that reach the changed
status verb, snapshot, ratchet and acceptance fixtures re-ran green: 543 cases, 0 failures.

### `@manual` scenarios

- **228/01 task 01 · accepting a real milestone costs seconds.** A scratch worktree of `b3dbac3c` with 227's
  SPEC set back to `in-review`, `AOF_GLOBAL_HOME` isolated:
  `aof work status 227 done --gate-override "228/01 @manual timing check on a scratch copy; no gate is run here"`.
  Exit 0 in 4.28 s (`real 4.28`): `227 — in-review → done … Scoped audit: 0 errors, 1 warning(s)`, and the
  warning `evidence-registration-unchecked` printed beneath it. PASS against the 30 s bound.
  verifies → `stories/01_story_acceptance-gates-run-in-code/tasks/01_milestone-acceptance-runs-its-audit.feature`
- **228/02 task 01 · 222's own parked run is reclaimed by the next run-start.** Before: run
  `20261207T135637180Z-0005`, verify phase, node-7297, `running`, last beat 2026-12-07T13:59:31Z (STATE,
  2026-12-10 17:25). The next run-start in this repository was 228/01's mint, `20261210T195200434Z-0000`. After,
  read 2026-12-11 with `aof work run-status 222 --json`: `state: failed`, `failureReason: runtime_offline`,
  `reclaimedAt: 2026-12-10T19:52:00.434Z`, and `aof work find 222` still answers `status: done`. PASS.
  verifies → `stories/02_story_a-parked-run-does-not-outlive-its-item/tasks/01_sweep-accepted-items-on-run-start.feature`
- **228/03 task 01 · the SPEC's outsider check on a freshly looped item.** A separate local clone of
  `b3dbac3c` (its own refs, so no ratchet ref reaches this repository) and its own `AOF_GLOBAL_HOME`. It held a
  new backlog milestone with one small, real defect: the `evidence-registration-unchecked` warning names
  `src/work-audit/census.mjs`. It was looped with
  `aof work loop evidence-warning-names-the-census-home --autonomous --model sonnet --model code-review=sonnet`,
  in a clean environment (the desktop LaunchAgent's PATH, `HOME`, `USER`, `LOGNAME`), with code review on.
  The loop promoted it to 231, refined one story, and drove 231/00 through `continue`, `review` and `verify`,
  all `done`. The lane commit changed `packages/work/src/audit/evidence.mjs` and its test. The milestone's own
  verify then stopped on its regression gate in the scratch clone, which is outside this check.
  `aof work controls record 231/00` (the item that held the build) answered, under `## What ran`:
  `loop:autonomous-cascade` (phases continue → review → verify), **`loop:build-to-green`** (phases `continue`),
  **`loop:review-fix-rereview`** (phases `review`) and `loop:verify-triage-accept` (phases `verify`), all
  under one loop run id, with 3 of 3 runs carrying a declaration. PASS. Getting there took five launches
  (F-04, F-05).
  verifies → `stories/03_story_each-phase-is-credited-to-its-loop/tasks/01_credit-each-inner-loop.feature`
- **228/04 task 00 · the verdict is measured and recorded.** Recorded in the story's own `VERIFICATION.md`
  (the verdict delete, 60 proposals behind 7 obstacles, 0 of 3 acceptor rows eligible). Read and accepted.
  verifies → `stories/04_story_tune-earns-its-place-or-goes/tasks/00_measure-and-record-the-verdict.feature`
- **228/05 task 02 · the update moves the registry in a real consumer repository.** Recorded in the story's
  own `VERIFICATION.md` (17 created, 17 removed, `.aof/loops/` gone, `controls check` exit 0). Read and
  accepted; this repository holds `.aof/controls/` and no `.aof/loops/` at `b3dbac3c`.
  verifies → `stories/05_story_the-family-is-aof-work-controls/tasks/02_update-moves-the-registry.feature`

### The SPEC's three outsider checks

- A build that deletes a scenario is caught by the ratchet before the gate: FF-22801 (and its red probe above),
  and 04's own move, which the ratchet refused `ratchet-closed-set-opened` until the test pinned a closed face
  (STATE, 228/04).
- `aof work controls record` on a freshly looped item names the build and review loops it ran: 228/03 task 01
  above.
- `aof work tune` either commits a proposal or no longer exists: it no longer exists (228/04; held by
  `test/planning/tune-verdict-surface.test.mjs`).

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | The stream-wide `aof work validate` reports 17 `reads:` entries in delivered stories (127/01, 148/02, 153/05, 157/01, 157/02, 160/06, 160/10) as paths that do not exist. 228/04 deleted those files. The resolver accepts a rename, a forward or an archive move, not a deletion, and a delivered record may not be edited. `aof work validate 228` passes, and no suite validates this repository's stream. | Record rule | Non-blocker for 228 (operator decision) | Distinct from m128/F-128-F, whose cause was squashed renames. The backlog milestone `delete-the-rename-ledger` settles it by design ("`validate` checks `reads:` only on live stories"). An `F` forward record would invent a successor that does not exist. | Backlog milestone `delete-the-rename-ledger` | Deferred by the operator's decision (2026-12-11): 228 is accepted carrying the stream-wide red, which that milestone discharges. |
| F-02 | An inner loop's engagement in `controls record` compares the shell's per-phase cycle count with the inner loop's own ceiling (build-to-green's `buildNoProgressRounds`, 2 by default), so a third build cycle would render "over the bound" when no no-progress limit was reached. | Contract | Non-blocker | Confirmed by reading `packages/work-graph/src/record.mjs` and `record-render.mjs`. The record never gates, and E5 fixes the cycle count, so the remedy is a contract choice. Gap recorded in 228/03's OUTCOME. | Backlog | Deferred |
| F-03 | FF-22803's register row cited `test/arch/run/acd-parked-run-on-done-item-reclaimable.test.mjs`, which was never created. Its five legs live in `acd-run-reclaim-stale-only.test.mjs`. The `pending` marker held doctor at a warning. | Control register | Blocker (accept rule) | Recurrence of the class of m57/F-57-03-3 (a register citing a non-file) on another control. | 228 (verify) | Fixed at verify: the row names the real file, and every `pending` marker is dropped. `aof work doctor 228` reports no `control-unresolved`. |
| F-04 | A standalone backlog story looped with `aof work loop <slug>` stops after refine. `work:next` on the story's own scope answers `done`, and the loop prints "Build phase complete — every story in review" and "loop done" while the story stays `in-progress`, unbuilt. The same happens with `--refine per-story`, and at 227's gate commit `bb3fabe7`. | Code (loop) | Non-blocker for 228 | Not 228's: reproduced before any 228 code. No prior finding matched. | Backlog | Deferred |
| F-05 | A loop started from a shell whose PATH has no `claude` fails its first session in 9 s as bare `agent_error` with no session id, while a trust prompt or an MCP prompt each get a halt that names the remedy. | Code (loop launch) | Non-blocker | Distinct from m63/F-63-J (resolvable but unauthenticated). | Backlog | Deferred |
| F-06 | The `evidence-registration-unchecked` warning names `src/work-audit/census.mjs`; the module is `packages/work/src/audit/census.mjs` (`packages/work/src/audit/evidence.mjs:640`). | Copy | Non-blocker | Pre-existing; one of many pre-split `src/` paths (m128/F-128-E). The 228/03 loop check fixed it, with a test, in its scratch clone only. | Backlog | Deferred |
| F-07 | `aof test` over 591 named files ran its shard, then sat idle (0.4% CPU, no child, empty output) for 17 minutes until stopped; the same files ran to completion by direct `test-shard` in four chunks. | Tooling | Non-blocker | Not reproduced or diagnosed; recorded so a second occurrence is recognised. | Backlog | Deferred |
| F-08 | FF-20801 and FF-19004 were red on 228's own code: the ratchet gate's `recordedStatus` read the story's record doc directly, bypassing the selected work-item store, and `contract-snapshot.mjs` built its tree with a second `GIT_INDEX_FILE` + `write-tree` recipe, a second producer of the content key. FF-22801's third leg pinned that second recipe. | Code | Blocker | 228's own (01 and 00), red since 617fd494. | 228 (verify) | Fixed at verify: `recordedStatus` reads `readItemMeta(item, await readWorkItemView(workspace))`, the store the writer moves through. The snapshot takes its tree from `treeKey`, injected by the ratchet binding, and FF-22801 now requires that. |
| F-09 | FF-7106 was red on 04's and 05's `files:`: bundle members declared without the manifest and their tracked renders. | Contract record | Blocker | Recurrence of the STATE note (refine does not run FF-7106 over the `files:` it writes). | 228 (verify) | Fixed at verify: the nine missing paths are declared. |
| F-10 | Seven cases asserted v1 facts about this repository's own config and renders, which `aa69257b` re-rendered at prompt version 2, orchestrated: 77/05 02.2 and 02.3 and 225/04 task 02 (routing), 155/01 (the unset default), FF-15303 leg 3 and FF-20106 legs 1 and 3 (the v2 refine names the recall, not the role), and 210/00's two map-tests cases (the Codex v2 testing step lives in the workflow contract its skill names; v2 says "structural lens"). | Test premise | Blocker (gate) | Red since 227's green gate, from the render commit, not 228. v2 carries every protocol each case checks, so the cases were widened to accept either version's wording, or to read v1 facts from a fresh v1 project, and 02.3 (c) now measures the capability gap rather than ruling it out. | 228 (verify) | Fixed at verify. |
| F-11 | 228/05 E16's premise is vacuous: no delivered register cites `.aof/loops/` in an enforced-by cell, so ADR-006 §3's "a delivered citation still resolves" is untested. | Test coverage | Non-blocker | Confirmed (STATE, 228/05 review). Gap recorded in 228/05's OUTCOME. | Backlog | Deferred |
| F-12 | 228/00's open Nits: `--base`/`--base-reason` on an `in-review -> done` move are accepted and ignored; a `stream.reindexed` reactor that dies between create and delete leaves two refs on one commit, and every redelivery then reports a conflict; E11's assertion message is misleading. The fourth Nit (FF-22801's header cites an ADR-001 clause the ADR did not name) was fixed at verify as ADR-001 §5. | Code | Non-blocker | Recorded at 228/00's review close. The first is a gap in 228/00's OUTCOME. | Backlog | Deferred |

## Regression gate

`aof work regression-gate 228` ran once, at `6a96e720` (2026-12-11, 32.1 min, sharded): **red** on three cases,
recorded in [REGRESSION.md](REGRESSION.md). Each was fixed at `ded96e99` and runs green by suite:

- *workspace-boundaries / all actual owners are scanned* — the runtime-audit stamp of `contract-snapshot.mjs`
  was stale after F-08's change; the audited `execFileAsync` call is byte-identical, so the source digest is
  re-stamped and the entry's reason names the new recipe.
- *command-core / workspace packages pass their package-local suites* — `@aof/work`'s native
  `status-gate.test.mjs` pinned the gate reading the record doc directly. Its fixture now answers through a
  selected store, which is what the door reads since F-08.
- *141/03 the renders, the manifest and the lock agree with the source* — another F-10 case: it compared this
  repository's v2 renders with the v1 source. It now reads the source of the version the repository renders,
  and accepts the Codex v2 procedure's own statement of the `--thinking` stop.

`test/bundle/adapters.test.mjs`, `test/bundle/core-workspace.test.mjs`, `test/command/command-core-contract.test.mjs`
and the ratchet, store-boundary and FF-22801 suites: 84 cases, 0 failures; `node scripts/test-workspace.mjs
@aof/work`: exit 0. Per the operator's standing rule, the gate is not re-run: the milestone's `done` takes a
`--gate-override` citing this run and these fixes.

## Accept decision

- **Accepted 2026-12-11:** 228/00, 228/01, 228/02, 228/03 and 228/05. Each passed its `@executable` and fitness
  checks and its `@manual` evidence, `aof work validate 228` passes, and no blocker finding is open. None owes a
  code review, and none holds `@uat` work.
- **Accepted 2026-12-11, on the operator's decision:** 228/04 and the milestone. 228/04 passed every gate of its
  own; the stream-wide `validate` red it causes (F-01) is carried, and routed to the backlog milestone
  `delete-the-rename-ledger`. The milestone's `done` takes a `--gate-override` citing the gate run above and its
  fixes at `ded96e99`, under the operator's standing rule against re-running a gate whose reds are fixed.
