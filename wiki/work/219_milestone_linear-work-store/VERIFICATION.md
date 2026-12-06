---
doc: verification
---
# 219 · A project can keep its work-item tracking in Linear, and the aof work verbs behave as they do over files — Verification

## Fitness functions

| id | enforced by | result | red probe |
|---|---|---|---|
| FF-21901 | `test/arch/work/acd-board-provider-boundary.test.mjs` | Green at 219/01 (2026-12-04): Linear's GraphQL and OAuth endpoints, the credentials path, its mutation documents and `@linear/` imports appear only in the example under `test/golden/fixtures/work-stream/linear/`. | Recorded 2026-12-04. `"https://api.linear.app/graphql"` and an `issueUpdate(id: $id, …)` mutation document were appended to `packages/work/src/commands/board-publish-stream.mjs`. Both "provider details stay in the selected project adapter" and the publish-stream case failed, naming `board-publish-stream.mjs:13` and `:14` as "provider-specific call or value". The plant was then removed. The control also keeps a synthetic probe case. |
| FF-21902 | `test/arch/work/acd-board-writes-through-the-journal.test.mjs`, registered in `test/arch/work/index.mjs` | Green at 219/02 (2026-12-04): `applyChanges` is called only in `board-publication.mjs` and `board-conflicts.mjs`, beside the store interface's forwarding. | Recorded 2026-12-04. `export const probe = store => store.applyChanges({ changes: [] });` was appended to `packages/work/src/commands/board-publish-stream.mjs`. The control failed "applyChanges is called only by the publication journal", naming `packages/work/src/commands/board-publish-stream.mjs:13`. The plant was then removed. The control also keeps a synthetic probe case. |
| FF-21903 | `test/arch/work/acd-board-templates-load.test.mjs`, registered in `test/arch/work/index.mjs` | Green at 219/05 (2026-12-05): the linear and azure-devops templates load with the shared loader, every declared operation and capability binds, the golden lanes read the shipped definitions, and board init names no template. | Recorded 2026-12-05. `setup: setup` in `packages/work/assets/boards/linear/board.yaml` was changed to `setup: prepareTheBoard`. "every shipped board template loads with the shared definition loader" failed with "Board operation setup requires a callable export named prepareTheBoard". The file was then restored, and the control passed 3/3. The control also keeps a synthetic probe case. |
| FF-21904 | `test/arch/work/acd-board-document-writes-one-door.test.mjs`, registered in `test/arch/work/index.mjs` | pending — declared at 219/06's contract (2026-12-05); it lands with 219/06. | Owed when it lands: plant a `writeDocuments` call in a command module and record the failure observed. |

## Verification evidence

**2026-12-04 · `aof:verify 219` · product owner (inline).** Run on the uncommitted working tree on
`chore/218-autonomous-refine-decides`, with `AOF_GLOBAL_HOME` isolated.

- **Native `node:test` files.** `packages/core/test/application.test.mjs` and
  `packages/mesh/test/projections.test.mjs` ran together, beside the array-suite run below. The
  first run failed one case: 219/04 task02 "the control serving a workspace whose definition
  declares access: control arms board poll" (F-01). The case passed 5/5 alone. After the F-01 fix
  both files pass, 19/19, again under the same load. verifies → 219/04 task02.
- **No credential in the evidence.** The milestone folder, the Linear example
  (`test/golden/fixtures/work-stream/linear/`), `linear-recordings.json` and `linear-board.mjs`
  were searched for `client_secret`, `clientSecret`, `access_token`, `accessToken`,
  `Authorization`, `Bearer` and `lin_api_`/`lin_oauth_` token prefixes. Each hit is a field name in
  code, the README's `"…"` placeholder, or RESEARCH prose. No value is found. verifies → 219/03
  task03 "No credential appears in the evidence" (its first half; the second half, the lane counts,
  is asserted by `209/05 task00 · The file-mode lanes still run beside the board lanes` in the
  array run).
- **Validate and doctor.** `aof work validate` PASS. `aof work doctor 219` reports no error and no
  `control-unresolved` at either severity. Its warnings are stream-wide (numbering gap, no
  `work.controls.runners`, no `work.rubric.report`, depends edges).
- **The array suites.** One `aof test` run of 16 suites (record `20261204T172852010Z-795c52fd69d3`,
  tree `795c52f`, 20 min wall): the store suite, `test/golden/work-stream.test.mjs` with the
  Azure, alternate and Linear board lanes, the board and work-command arch controls (FF-21901,
  FF-21902, FF-12702, FF-12706 and the CLI bijection and route coverage), the bundle and command
  censuses, and the three 219/04 mesh suites. One case failed:
  `workspace-boundaries/all actual owners are scanned and every owned array case is registered
  exactly once` (`test/bundle/core-workspace.test.mjs`). The runner's own baseline
  (`20261204T172852005Z-b96ecb7571a0`, HEAD `1a025e14`) fails it the same way, so it predates 219
  (STATE records it). Every other case passed, including the lane-count case that pins the Linear
  lane at 150 cases. verifies → every `@executable` scenario of 219/00–04.

### 219/05 live run on VoiceVox (task 05)

**2026-12-05.** software-factory, workspace `voicevox`, team `VOI`, app "AOF".

- **Sign-in passed.** The operator ran `aof work board init linear` in a terminal and typed the
  client ID and secret. Linear accepted the client-credentials grant, and the credentials were
  saved owner-only.
- **The setup read failed, and was fixed.** The next request answered HTTP 400 "Query too complex".
  The setup query nested the team's states and labels, with descriptions, under `teams(filter:)`,
  and Linear's complexity limit refused it. The adapter's own, smaller team query passes. Setup now
  makes three reads (`team(id:)`, `projectStatuses(first: 100)`, `projectLabels(first: 250)`), each
  measured as passing on VoiceVox. Linear's refusal text now reaches the message ("Linear answered
  HTTP 400: Query too complex."), with a regression case in `test/work/board-init.test.mjs`.
- **The mutation shapes match Linear's schema.** A read-only introspection of
  `WorkflowStateCreateInput`, `ProjectStatusCreateInput`, `IssueLabelCreateInput`,
  `ProjectLabelCreateInput`, their update inputs and the four payloads matches every field
  `setup.mjs` sends and reads.
- **The dry run passes live.** `aof work board init linear --dry-run` sets `board.workspace =
  voicevox` and `board.team = VOI`, keeps 3 described items, would describe 11 statuses, and would
  create the "Work type" group and its 7 labels for issues and for projects.
- **Linear refuses the admin scope.** The first real run listed all 26 changes for an
  administrator and made none: every create had gone through a token minted with
  `read,write,admin`, and Linear answers that grant `invalid_scope` ("Invalid scope: admin"), read
  back 2026-12-05. Setup now uses the app's own `read,write` token for every change, lists only
  what Linear refuses (each with where a Linear admin makes it), and does the rest. ADR-006 is
  amended to match. A refused label group lists its labels and never orphans them (E17 cases).
- **The labels a team owns are refused; workspace labels are not.** The app may not create a
  team's issue labels ("not allowed to take action"), but may create workspace labels, so setup
  creates the issue labels workspace-wide. Label names are unique across groups regardless of case,
  so the hand-made "AOF type" labels clashed with the new ones ("duplicate label name"). Setup now
  checks for a clash before it writes and names the label to rename or remove.
- **The "AOF type" labels are removed.** With the operator's yes (2026-12-05), the "AOF type"
  issue-label group on team VOI and the project-label group were deleted in Linear, with their
  7 labels each. No AOF item carried them: nothing had been published to the board yet. The next
  dry run found no clash.
- **The real run passed (E14).** The operator ran `aof work board init linear` in software-factory.
  - **Adopted:** the 7 existing statuses and labels that already matched.
  - **Created:** the issue-label group "Work type" and its labels Epic, Story, Task, Chore,
    Research, Acceptance and Prototype, workspace-wide; and the project labels Work type/Story,
    Task, Chore and Prototype.
  - **Descriptions filled:** none. Linear lets only an admin edit an issue state or a project
    status, and the admin scope is not granted. Init printed a note naming the 11 statuses
    (Backlog, Todo, In Progress, Done; Backlog, Planned, In Progress, Blocked, Completed, Paused,
    Canceled) as optional to describe in Linear by hand.
  - **The board was selected** in `.aof/aof.config.json`, init printed "Board ready.", and
    `aof work board access` then passed in the same terminal ("Board access verified for
    .aof/boards/linear/board.yaml"). `~/.aof/credentials/linear.json` is mode `0600`.
- **The import preview.** `aof work board publish --dry-run` in software-factory would create
  milestone 00 and its stories 00/00–00/07, parents first and each story after the stories it
  depends on, with none left off. The backlog is empty. Nothing was written; the real publish
  waits for the operator's yes, and is 219/03's E9.

### 219/03 E9 — the live migration of software-factory

**2026-12-05.** With the operator's yes, the operator ran `aof work board publish` in
software-factory.

- **Created and verified:** 00 (the project), 00/00, 00/01 and 00/02, each with its parent and its
  dependency on 00/00.
- **00/03 was created but not verified** (`work-board-values-unverified`), and publication stopped
  there, as it should. Its read-back differed only in rank: 3 was sent, and 1 came back.
- **A2, measured: Linear ignores a create's `sortOrder`.** The adapter sent `sortOrder` 0–3 on
  each create. Linear stored -41, -1072, -27 and -1100: each new issue went to the top of its
  status column. The rank read back follows that order, so it no longer matched what was sent, and
  00/02, verified at rank 2, read back 3. **An update keeps it:** `issueUpdate` with
  `sortOrder: 3` on 00/03 read back 3. **A sort-order change does not advance `updatedAt`** (A1, in
  part): the issues' revisions did not move.
- **Repaired by hand:** `sortOrder` 0, 1 and 2 were set on 00/00, 00/01 and 00/02, the issues AOF
  had just created. All five items then read back at their acknowledged rank.
- **Fix:** the adapter creates an item without its ref in the title, then one update names it and
  sets its `sortOrder` together. Until that update lands, the item has no ref, so it cannot shift
  its siblings' ranks: an earlier version that only re-sent `sortOrder` after the create left a
  stranded item at the top of its column, which changed a verified sibling's rank on the resume
  (golden E5, red, then green with this version). The fake Linear in the golden lane now ignores a
  create's `sortOrder`, as Linear does.
- **The migration finished.** With the fixed adapter copied into software-factory's
  `.aof/boards/linear/` (the only difference from the template), the operator asked for the rerun,
  and `aof work board publish` verified 00 and 00/00–00/03 and created and verified 00/04–00/07:
  "Published 4 item(s) anew; every item is verified on the board." Read back, all 9 items match the
  repo: ranks 0–7, statuses (00 In Progress; 00/00, 00/01, 00/07 Done; the rest In Review), parent
  00, and each dependency (00/05 on 00/00 and 00/03). E9 passes.
- **Finding F-02, a rerun did not recover a half-applied create.** Publication told the operator to
  rerun once the board answers, but an entry whose write was uncertain and whose read-back differed
  was never written again. With the adapter fix, a create and its `sortOrder` update are two calls,
  and the golden E5 ("Preview, interruption, resume and repeat") hit exactly that gap: an outage
  after the third create left that item stuck. Fixed in `reconcileBoardItem`: a create whose reply
  was lost, found by AOF's own key with other values, was never acknowledged, so it is adopted and
  the same intent is written again as an update. Every other unexpected read-back still stays
  pending (209/02's contract). New store case "219/03 F-02 · A lost create found with other values
  is adopted and written again": red with the rule removed (`work-board-values-unverified` on the
  resume), green with it.

### Owed

- **219/01 task04 (A1–A5, three `@manual`) and 219/03 task03 E7, E8, E9.** Each needs a Linear
  workspace and team, and an OAuth app with client credentials switched on, whose ID and secret are
  in `~/.aof/credentials/linear.json` on this control node. Since 219/05's live run, all of it is
  in place: workspace `voicevox`, team `VOI` and the "AOF" app, whose credentials are saved
  owner-only. E9's project is software-factory, and its real publish waits for the operator's yes.
- **219/03 task00 "The extra lane stays inside the gate's unit limit".** It is measured in the
  sharded gate, `aof work regression-gate 219`, which runs at the milestone's accept.

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | 219/04 task02's "arms board poll" cases (`packages/mesh/test/projections.test.mjs`) waited a fixed 150 ms for the first poll. The control case failed once under suite load at verify and passed 5/5 alone. | defect (test) | low | non-blocker, fixed in this verify: armed cases wait for the poll with a 5 s deadline, and absence cases keep the fixed window. Recall: the same class as m54/F-54-01-1 and m96/F-96-H, in a different place, so a distinct incident. | verifier | fixed: 19/19 under load |
| F-02 | 219/03 E9: publication stopped at 00/03 with `work-board-values-unverified` and advised a rerun, but an uncertain entry whose read-back differs is never written again, so no rerun could have recovered it. Root cause of the difference: Linear ignores a create's `sortOrder` (A2). | defect | medium | Fixed in this verify: the adapter sets `sortOrder` by update after each create, the fake Linear ignores a create's `sortOrder`, and a lost create found with other values is adopted and written again. | verifier | fixed |

## Accept decision

**2026-12-04 · product owner (inline) · `aof:verify 219`.**

- **219/00 · accepted.** Every scenario passes, and its suites pass apart from the case that also fails on HEAD.
- **219/02 · accepted.** Every scenario passes. FF-21902 passes, with its red probe recorded above.
- **219/04 · accepted.** Every scenario passes after F-01 (fixed, non-blocker).
- **219/01 · stays `in-review`.** Every `@executable` scenario passes and FF-21901 passes. The three
  `@manual` live-evidence scenarios (A1–A5) are owed, waiting on the Linear workspace and OAuth
  app. This is missing operator access, not developer rework.
- **219/03 · stays `in-review`.** Its `@executable` tasks pass, and the credential search passes.
  Live E7–E9 are owed for the same reason, and the unit-limit measurement belongs to the gate.
- **219 (milestone) · not accepted.** Two stories are open. No regression-gate row exists, and the
  219 work is uncommitted, so `aof work regression-gate 219` cannot run on a clean checkout yet.
