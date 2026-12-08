---
doc: verification
---
# 224 · A duplicate workspace id can be moved onto the canonical one — Verification

## Verification evidence

The stories' suites ran as one named `aof test` run (record `20261208T104255864Z-ab439aa41ac1-51959`,
tree `ab439aa`, green). After the sweep's fixes, the same suites ran with every failed control (record
`20261208T110809600Z-e2880e85e785-92988`, tree `e2880e8`, green). Case counts are from
`node scripts/test-shard.mjs` over the same files: 87 cases, 0 failures.

### 224/00 · The register, the censuses and the prune (verified 2026-12-08)

- **`packages/mesh/test/workspace-keyed-places.suite.mjs`**: the register's shape and the collision
  rule, 5 cases green.
- **`test/mesh/identity/prune-projection.test.mjs`**: the prune's dry run, apply, directive cascade,
  never-created tables and other-workspace scenarios, 7 cases green.
  `verifies → stories/00_story_workspace-keyed-register/tasks/00_prune-reaches-every-table.feature`
- **FF-22401 and FF-22402**: green, 3 cases each, with red probes below.

### 224/01 · The projection store and the journal (verified 2026-12-08)

- **`packages/mesh/test/rekey-sqlite-participants.suite.mjs`**: R1–R3, E1–E8 and the outlines over
  every workspace-keyed table, 29 cases green.
  `verifies → stories/01_story_rekey-sqlite-stores/tasks/00_projection-store-moves.feature`
- **`test/store/rekey-journal.test.mjs`**: R4, E11–E13 and the payload outline, 8 cases green.
  `verifies → stories/01_story_rekey-sqlite-stores/tasks/01_journal-moves.feature`

### 224/02 · The runtime files, the pins and the checkouts (verified 2026-12-08)

- **`test/mesh/identity/workspace-rekey-files.test.mjs`**: R1–R4, E1–E11, the loop-record outline
  and the identity-last ordering, 16 cases green.
  `verifies → stories/02_story_rekey-files-and-identity/tasks/00_runtime-records-move.feature`,
  `stories/02_story_rekey-files-and-identity/tasks/01_identity-moves.feature`
- **`packages/work-loop/test/services.test.mjs`** (native, `node --test`): the record homes'
  `rekeyWorkspaceRecords`, 7 of 7 green.

### 224/03 · The verb (verified 2026-12-08)

- **`test/mesh/identity/mesh-rekey-verb.test.mjs`**: R1–R3, E1–E9 and the `@bug @finding-F-01` case,
  through the real CLI, 14 cases green. The F-01 case was red with the store check removed and
  green with it.
  `verifies → stories/03_story_rekey-verb/tasks/00_preview-and-apply.feature`,
  `stories/03_story_rekey-verb/tasks/01_apply-refusals.feature`
- **FF-22403**: green, 3 cases, with a red probe below.
- **`tasks/02_live-rekey.feature` E10 (`@manual`), run live on this node, 2026-12-08.** The
  scenario first named the Windows control node and a worker. It was rewritten to this node: the
  milestone's claim is about any node that holds a duplicate.
  - *Procedure.* A scratch project `rekey-live` carrying `mesh.repo.published` and no pin
    published under its path-derived id `5e4a6ffa3abce736`, and item 01 moved to `in-review`.
    It was then pinned to `c0ffee0000224e10` (`mesh.workspaceId` and the repo marker) and
    published again. The live stores held both ids in seven tables and two descriptors, and
    `/api/mesh/status` listed `rekey-live` twice. The payload was deployed
    (`install-local --skip-ui`, build `57decd1e+dirty.20261208T113523`). The preview listed
    7 projection collisions, 2 journal moves, 1 descriptor collision and the history ADR-007 keeps.
    Then `aof mesh desktop stop`, `--apply`, a re-preview, and `aof mesh desktop run`.
  - *Result.* The apply exited 0 and wrote `~/.aof/mesh/rekeys/5e4a6ffa3abce736--c0ffee0000224e10.json`
    (projection 7 losers, journal 0, files 1). The re-preview, before and after the relaunch,
    answered "Nothing names 5e4a6ffa3abce736 on this node outside the history the rekey leaves",
    and no `5e4a…` descriptor came back. `/api/mesh/status` listed `rekey-live` once, under
    `c0ffee0000224e10`, with item 01 still `in-review`. Both daemons came back under the new
    payload. Cleanup: the scratch project was deleted and
    `prune-projection.mjs --workspace c0ffee0000224e10 --apply` removed its rows and descriptor.
    The fleet is back to its five workspaces.
  `verifies → stories/03_story_rekey-verb/tasks/02_live-rekey.feature`

### Pre-gate sweep (2026-12-08)

- **`node scripts/test-sharded.mjs --files <list> --no-lanes --jobs 6`** over all 572
  `test/arch` controls, the 26 suites that spell `aof work`/`aof mesh` usage, the command-count and
  prompt pins (`autonomous-shell-out-prompt`, `bundle-runtime-variants`, `application-assembly`),
  `yarn-installation`, `mesh-recovery-push` and `loop-diag`: 3,351 cases in 56 units, 15.9 min.
  It was red in 5 units on six cases, all 224's own (F-03 to F-08). One more unit,
  `application-assembly`'s "registration and CLI help start no process", was red in the pool and
  green alone. It was green alone again after the fixes.
- **The fix round:** the record above (tree `e2880e8`), plus `packages/mesh/test/commands.test.mjs`
  (native, 6 of 6), `packages/core/test/application.test.mjs` (native, 2 of 2) and
  `packages/effects/test/*.test.mjs` (native, 36 of 36). A second sharded run covered the 141
  `test/arch` controls that read store metadata, the assembly, the bindings or a `PLAN.md`: 810 of
  810 cases, 0 failures.

### Regression gate (2026-12-08)

- **`aof work regression-gate 224`** at `888051de`, in the main checkout beside the live daemons:
  17,025 of 17,060 registered cases in 242 units, sharded on 8 workers, 82.6 min. Red on two cases
  and one unit, all F-09. The 16 `not isolated` units (red in the pool, green alone) do not fail the
  row.
- **The fix round:** both red units replayed with the same files in the same order, run at the
  same time: unit 42 (six files, with `work-delegation.suite.mjs`) 120 of 120, and
  `test/loop/lane-is-local-slot.test.mjs` 35 of 35. The dispatch case had been red alone, run after
  the file's 28 earlier cases, before the fix.

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-22401 | `test/arch/store/acd-workspace-keyed-tables-census.test.mjs` | GREEN (3 cases) | Appended `const PROBE_SQL = "CREATE TABLE IF NOT EXISTS probe_t (workspace_id TEXT)";` to `packages/mesh/src/resync.mjs`. It failed: "every table created or altered with a workspace_id column is in the register with a disposition — register each in packages/mesh/src/workspace-keyed-places.mjs with a disposition (ADR-001)". The file was restored and matches HEAD. |
| FF-22402 | `test/arch/store/acd-workspace-keyed-records-census.test.mjs` | GREEN (3 cases) | Appended `const PROBE_KEYS = Object.freeze(["probeId", "workspaceId"]);` to `packages/mesh/src/resync.mjs`. It failed: "every key list carrying workspaceId and every path built from a workspace id is in the register — register each in packages/mesh/src/workspace-keyed-places.mjs with a disposition (ADR-001)". The file was restored and matches HEAD. |
| FF-22403 | `test/arch/store/acd-rekey-reads-the-register.test.mjs` | GREEN (3 cases) | Appended `const PROBE_TABLES = ["global_assignments", "global_item_branches"];` to `packages/mesh/src/workspace-rekey.mjs`. It failed: "the rekey and the prune spell no list of table names of their own — take the tables from packages/mesh/src/workspace-keyed-places.mjs". The file was restored byte for byte. |

## Findings

| id | observed | type | severity | triage | routed-to | status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | The preview opens the projection store and the journal, so on a node that has neither it creates two empty databases (224/03 review close). | defect (product) | low | Non-blocker, fixed in this verify at the operator's direction. The SQLite participants take each store's path and plan nothing, opening nothing, when its file is absent, and `isKnownOnNode` does the same. `@bug @finding-F-01` scenario in task 00. Recall: no candidate shares the cause (m126/F-26, m219/F-06, m63/F-63-M are irrelevant). A distinct incident. | verifier | fixed: the F-01 case red without the check, green with it |
| F-02 | A coded refusal under `--json` exits 0 with `ok: false`, while the human face exits non-zero (224/03 review close). | consistency | low | Non-blocker, no change. The verb follows `recover-push`'s deliberate shape (the coded result printed verbatim at exit 0), which the bijection control documents. Recall: m143/F-143-01 is the `--json` face as a read-only probe, a different cause. A distinct incident. | none | closed: by design |
| F-03 | `packages/mesh/test/commands.test.mjs` (native, run by `command-core-contract`) still pinned the package's twenty command definitions and id list, so `mesh:rekey` turned it red. 224/03's review never ran the mesh package's native suite. | defect (test) | medium | Blocked the gate, so fixed in this verify: the pin names `rekey`, `mesh:rekey` and 21. Recall: m147/F-147-01, m210/F-16 and m164/F-01 are the same class, a new command leaving a count pin that no story lane selects; each was fixed at the pin, as this one is (honoured). A distinct incident. | verifier | fixed: green in fix round `20261208T110809600Z` |
| F-04 | `test/arch/mesh/acd-mesh-command-cli-bijection.test.mjs` threw "unmapped subcommand rekey": the bijection's `--json` probe has no argv for the new verb. | defect (test) | medium | Fixed in this verify. The probe is a preview (`--from probe-from --to probe-to --json`), never `--apply`: a bijection probe must not perform the act it names. Recall: m128/F-128-B is the same class for `work:promote` (honoured). A distinct incident. | verifier | fixed: green in fix round `20261208T110809600Z` |
| F-05 | FF-16004: `aof work find 160` evaluated 777 modules against its ceiling of 771. The rekey binding statically imported the engine, both participant modules and the register, so every `aof` command loaded six modules more. | defect (product) | medium | Fixed in this verify. The binding imports only the command module, and loads the engine, the participants and the register on the first preview or apply. `rekeyRecordPath`, which nothing called, left the application's command tools, since an apply's result already carries `record`. The ceiling is raised to 773 with its reason: the binding and the command module, as 215 recorded for `work:auto-approve`. Recall: m221/F-02 and m172/F-172-04 raised it by a new verb's +N with a reason, and m160/F-10 deferred only onto the verb's own path (both honoured). A distinct incident. | verifier | fixed: green in fix round `20261208T110809600Z` |
| F-06 | FF-9603 (2): 224/00's `PLAN.md:11` restated the declared path `test/arch/store`. | defect (record) | low | Fixed in this verify: reworded to "the other store controls". Recall: m203/F-04, m127/F-19, m172/F-172-07 and m144/F-02 are the same cause in other plans, each fixed by rewording (honoured). A distinct incident. | verifier | fixed: green in fix round `20261208T110809600Z` |
| F-07 | m42-item-3: `packages/mesh/src/workspace-rekey.mjs` held two new silent catch sites: a comment-only `catch` in `idRefusal`, and `.catch(() => {})` on the failed apply's record write. | defect (product) | medium | Fixed in this verify. `isWorkspaceId` returns `false` from its catch. The failed apply now names a record it could not write (`recordError`, and in the refusal's text) rather than swallowing it, and names the record's path when it was written. Recall: m135/F-135-05 (a comment-only catch) and m57/F-57-M-8 are the same ratchet's reds (honoured). A distinct incident. | verifier | fixed: green in fix round `20261208T110809600Z` |
| F-08 | m42-d5: `packages/mesh/src/rekey-sqlite-participants.mjs` mutates `events` without being one of its declared writers. It also rewrites and deletes rows in eight projection fact tables through templated SQL (`UPDATE ${item.table}`), which the control's matcher cannot see. | defect (product) | medium | Fixed in this verify. The participant is declared a writer of `events` (`packages/effects/src/store-metadata.mjs`) and of the eight fact tables the register moves (`packages/mesh/src/store-metadata.mjs`), citing 224/ADR-002. The matcher's blind spot for templated table names stays: it was found here and is not 224's to close. Recall: no candidate shares the cause. A distinct incident. | verifier | fixed: green in fix round `20261208T110809600Z` |
| F-09 | The regression gate at `888051de` was red on 220's `work advise CLI reads the project opt-in…` (`spawnSync … ETIMEDOUT` at its 15 s limit), on 69/04's `independent dispatch processes observe inspect-plan-materialise atomically` (`timed out waiting for …/.first-lane-opened` at 30 s), and on `lane-is-local-slot.test.mjs: executed -1`, both red again in their solo retries. Measured: while these suites run, macOS `syspolicyd` holds 64–85% CPU and a bare `node -e 0` takes 10–26 s to boot (0.1 s idle). The dispatch child had not run its first line when the wait gave up. The fixture then removed its repository, and the child's unhandled rejection ended the unit. The dispatch red was already in 222's gate row and was not fixed by 222's override. | defect (test) | medium | Blocked the gate, so fixed in this verify. Neither wait asserts speed. `waitForPath` now also ends when the child exits (naming its stderr), has a 300 s liveness fuse, and on failure reaps the child and reads its result, so nothing is left unhandled. The advise suite's two CLI children take a 120 s fuse (`CLI_FUSE_MS`). Not 224's code: no file 224 changed is on either path. Recall: m222/F-10, m54/F-54-01-1, m172/F-172-13 and m69/F-69-V22 are the same class, a fixed window losing to node's process creation under load (honoured); m96/F-96-H is a sleep-synchronised row (irrelevant). A recurrence of m222/F-10's cause. | verifier | fixed: both units replayed green, 120/120 and 35/35 |

## Accept decision

- **224/00**: accepted 2026-12-08. Its suites are green (12 cases), and FF-22401 and FF-22402
  were each probed red, then green. F-06, its `PLAN.md` wording, was fixed in this verify.
  `aof work validate 224` passes, doctor reports no `control-unresolved`, no blocker is open and
  no code review is owed.
- **224/01**: accepted 2026-12-08. Its suites are green (37 cases). F-08, its participant's
  undeclared fact writes, was fixed in this verify. Validate passes, doctor reports no
  `control-unresolved`, no blocker is open and no code review is owed.
- **224/02**: accepted 2026-12-08. Its suites are green (16 cases, plus 7 native). Validate
  passes, doctor reports no `control-unresolved`, no blocker is open and no code review is owed.
- **224/03**: accepted 2026-12-08. Its automated scenarios are green (14 cases, with the
  F-01 case), FF-22403 was probed red, then green, and F-01, F-03, F-04, F-05 and F-07 were fixed
  in this verify. E10 (`tasks/02_live-rekey.feature`, `@manual`) was rewritten to this node and run
  live on a real duplicate seeded in its stores (evidence above). Validate passes, doctor reports
  no `control-unresolved`, no blocker is open and no code review is owed.
- **224 (milestone)**: accepted 2026-12-08 on a recorded override. One regression gate ran, at
  `888051de`: red on F-09 alone, two cases and one unit, none in 224's code, and fixed in this
  verify with both units replayed green. No second gate was run. The four stories are accepted,
  F-02 is closed by design, and every other finding is fixed. OUTCOME names one open gap, the
  fact-writer control's blindness to templated SQL.
