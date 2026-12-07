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
| FF-21904 | `test/arch/work/acd-board-document-writes-one-door.test.mjs`, registered in `test/arch/work/index.mjs` | Green at verify (2026-12-06), 3/3: `writeDocuments` is called only in `board-documents.mjs` and the loader's binding in `board-definition.mjs`, and the Linear template names no work-dir path and reads no file. | Recorded 2026-12-06, on a copy of the working tree (so the running suites never saw the plant). `export const probe = board => board.writeDocuments({ items: [] });` was appended to `packages/work/src/commands/archive.mjs`. "only the document sync writes documents to a board" failed with "writeDocuments is called only by board-documents.mjs", naming `packages/work/src/commands/archive.mjs:284`. The copy was then discarded. The control also keeps a synthetic probe case. |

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

### 2026-12-06 · `aof:verify 219` (second pass) · product owner (inline)

Run on the uncommitted working tree on `chore/218-autonomous-refine-decides` (219/07 and 219/08
uncommitted), with `AOF_GLOBAL_HOME` isolated.

- **No credential in the evidence.** The milestone folder (run records included), the shipped
  Linear template (`packages/work/assets/`), `test/golden/fixtures/work-stream/`, software-factory's
  `wiki/` and its `.aof/board-state/` were searched for this node's actual client secret, read
  from `~/.aof/credentials/linear.json` into a variable and never printed: 0 files hold it. A search
  for `lin_api_`/`lin_oauth_` token values found none. The field-name search repeats the 2026-12-04
  result: each hit is a field name in code, a `"…"` placeholder or scenario prose.
  `~/.aof/credentials/linear.json` is mode `0600`. verifies → 219/03 task03 "No credential appears
  in the evidence".
- **Board access in the daemon's environment, by the CLI (partial).** In software-factory, with
  exactly the LaunchAgent plist's `PATH` plus `HOME`, `USER` and `LOGNAME`, `aof work board access`
  answered "Board access verified for .aof/boards/linear/board.yaml." (exit 0). The desktop
  preflight itself was not run: the installed payload is `43bf9e88+dirty.20261115T153559`, built
  before 219, so the daemons hold no Linear board-access row yet. That needs `install-local` and a
  desktop restart, which are the operator's to ask for. partly verifies → 219/03 task03 E8.
- **software-factory's milestone 00 is not accepted, and nothing was cleared.** Its SPEC reads
  `in-progress` (00/00, 00/01, 00/07 done; 00/02–00/06 in-review). wiki/work still holds its 20
  Markdown documents, 21 `.feature` files and its mocks, and `archive/` holds nothing. The board
  state (`.aof/board-state/`, last written 2026-12-05 16:31) holds links only: no document base, so
  no document push has run there. **Two files are deleted in software-factory's uncommitted
  tree**: 00/07's `OUTCOME.md` and `RETROSPECTIVE.md`, both committed in `3b693e2`. With no push
  and no archive run, AOF's document sync is not the cause, and the repo carries other unrelated
  uncommitted work. They are named here for the operator to check before 219/09 runs. verifies →
  219/09 task02 E7 (as of today; it is re-read at 09's live run).
- **F-03 found.** `aof work find 00` in software-factory refused with `work-board-ambiguous-ref`. A
  read-only `readItems({})` through the installed adapter returned 13 rows: the 9 published items
  and 4 issues AOF never created, each faulted `linear-board-record` "has a missing ref". See
  Findings.
- **The installed template is stale.** software-factory's `.aof/boards/linear/` differs from the
  shipped template in `adapter.mjs`, `graphql.mjs`, `setup.mjs`, `setup.json`, `README.md` and
  `board.yaml`, and has no `documents.mjs`. 219/07 task03 and 219/09 cannot run until it is
  refreshed (STATE, 219/07 review close).
- **Validate and doctor.** `aof work validate` PASS. `aof work doctor 219` reports no error and no
  `control-unresolved` at either severity (FF-21904 has landed). Its warnings are stream-wide or
  advisory: `mtime-ahead-of-updated`, the numbering gap, no `work.controls.runners`, no
  `work.rubric.report`, unwitnessed `depends:` edges, and 219/05's example map holding 7 rules.
- **Native `packages/core/test/application.test.mjs`:** 2/2 pass (catalog count with the board
  verbs).
- **The array suites.** One `aof test` run of 21 suites, green with no failure (record
  `20261206T163801376Z-f02206687804-67605`, tree `f022066`, 23m52s wall): the store suite;
  `test/golden/work-stream.test.mjs` with the Azure, alternate and Linear board lanes, re-run because
  06–08 changed the Linear adapter and the archive case; `golden-harness`; the 219 board suites
  `board-init`, `board-documents`, `board-repo` and `board-archive`; `work-archive-is-a-move`; the
  board and archive arch controls (FF-21901–FF-21904, archive-never-renumbers, FF-12702, the
  `test/work/` budget, the CLI bijection and route coverage); the bundle censuses
  (`yarn-installation`, `core-workspace`); and the application assembly and command-core contract.
  The `core-workspace` case that failed at HEAD on 2026-12-04 now passes (restamped at 219/06).
  219/04's mesh suites were left out: 04 is accepted and nothing it owns changed since. verifies →
  every `@executable` scenario of 219/01, 219/03, 219/05, 219/06, 219/07 tasks 00–02 and 219/08.

### 2026-12-06 · `aof:verify 219` (third pass, the operator's go for live work) · product owner (inline)

The operator said to go ahead with the live work. The auto-mode permission classifier then refused
two actions, and neither was retried another way: the real `aof work board init linear` in
software-factory (it writes labels and an initiative to VoiceVox), and `aof mesh desktop stop &&
aof mesh desktop run`. So nothing was written to VoiceVox in this pass. Every Linear call below is a
read or a token grant.

- **F-03 fixed and checked live.** With `makeSnapshot` skipping an unlinked row with no ref,
  `aof work find 00` and `aof work list` in software-factory answer milestone 00 and its 8 stories,
  and none of the team's four issues is listed. verifies → 219/07 task04.
- **software-factory's template copy refreshed.** The installed copy was backed up to the session
  scratchpad, then replaced with the shipped template. `board.yaml` kept its two values (`workspace:
  "voicevox"`, `team: "VOI"`) and gained `documents: board`, the two document operations and the
  75 s poll. `documents.mjs` was added. `board.repo` and `board.initiative` are still unset, because
  init did not run.
- **219/07 task03, the dry run only.** `aof work board init linear --dry-run --set
  board.initiative=software-factory` would set `board.repo = software-factory` and
  `board.initiative = software-factory`, keep 19 existing statuses and labels, describe 11
  statuses, create the issue and project label groups "Repo" with "Repo/software-factory" in each,
  and create the initiative "software-factory". It wrote nothing. The real run is owed.
- **A3, A4 and A5 measured, F-04 found and fixed.** Read-only probes through the template's own
  transport, with `fetch` wrapped to log Linear's `x-complexity` and rate-limit headers and never
  a token. The results are in 219/01 VERIFICATION. The first poll probe failed with HTTP 400 on
  `issueRelations(filter:)` (F-04). After the fix, the same probe answered live: 4 requests,
  10,305 points, coverage true. verifies → 219/01 task04 (A3, A4, A5), 219/01 task05.
- **The poll interval is now 75 s** in the template and in software-factory's copy, set from A3.
- **The suites, after F-03 and F-04.** `aof test --failed` after F-03: 3 suites green (tree
  `da89d51`). Then one run of the 8 suites that drive the Linear template's adapter (the golden
  work-stream lanes, `board-init`, `board-repo`, `board-documents`, `board-archive`) and the template,
  boundary and FF-21904 controls: green, no failure (record `20261206T180109982Z-a526978fddeb-19293`,
  18m10s). The store suite was left out: F-03 is its only shared change, and `board-repo` covers it.
- **Red probes.** F-03's case failed with `work-board-ambiguous-ref` with the skip removed. F-04's
  case failed with "Linear answered HTTP 400: Unknown argument "filter" on field
  "Query.issueRelations"" with the old relations query restored. Each passed again with its fix.

- **The payload is installed** (`02670ef1+dirty.20261206T174307`, `~/.aof/bin/aof --version`), but
  the daemons still run the old one (the restart was refused). 219/03 E8 is still owed.

- **219/07 task03, live (the operator, 2026-12-06).** In software-factory, `aof work board init
  linear --set board.initiative=software-factory` set `board.repo = software-factory` and
  `board.initiative = software-factory`, kept 19 statuses and labels, and **created** the issue label
  group "Repo" with "Repo/software-factory", the project label group "Repo" with
  "Repo/software-factory", and the initiative "software-factory". The app was allowed to create
  each of them. Descriptions were not added to the 11 statuses, because only an admin may edit them
  (as at 219/05). "Board ready." verifies → 219/07 task03.
- **F-06 found right after.** `aof work board publish --dry-run` planned `create` for 00 and
  00/00–00/07. The read-only checks are in Findings. The operator was told not to run the real
  publish.

- **F-06 fixed (the operator chose init as the adoption path).** A definition may declare `identity`,
  and the Linear template declares `[workspace, team]`. The journal is named by those keys, and a
  journal named the old way is adopted at its first write claim. `board init` labels every linked
  item and files linked projects under the initiative (`issueAddLabel`, `projectAddLabel`,
  `initiativeToProjectCreate`, introspected on VoiceVox). New cases in `board-repo` and
  `board-init` (219/07 task 05): each was red with its fix removed (the journal case read `link`,
  and init made no adoption) and green with it. Suites: 14 suites, record
  `20261206T190331081Z-290029dcab0f-52413`, 24m43s. Every case passed apart from the runtime audit:
  `board-definition.mjs`'s source digest was stale after the loader edit. It was restamped with its
  reason, and `core-workspace` no longer names it (record tree `ae70afe`). That suite still fails on
  `packages/execution/src/model-ask.mjs`, which another session's uncommitted 221 work is changing.
  That failure is not 219's.
- **software-factory after the fix, both dry runs, read-only.** software-factory's copy was synced
  (every template file identical, and `board.yaml` differs only in its values). `aof work board
  publish --dry-run` plans `verify` for 00 and 00/00–00/07 by their board IDs, and creates none.
  `aof work board init linear --dry-run` would "label 9 linked item(s) Repo/software-factory: 00/07,
  …, 00" and "file 1 linked project(s) under initiative "software-factory": 00". Neither renamed the
  journal (`3474fa9f…` is still the only one).

- **F-06 checked live (the operator, 2026-12-06).** `aof work board init linear` in software-factory
  "created Repo/software-factory on 9 linked item(s): 00/07, …, 00" and "created initiative
  "software-factory" on 1 linked project(s): 00". It kept 24 statuses and labels, and its
  description note was the same as before. Read back: the Repo-filtered read returns exactly the nine
  and none of the team's four own issues, and project 00 carries `Repo/software-factory` and
  `Work type/Epic` and sits in the "software-factory" initiative. The journal kept its name. The run
  took about two minutes and printed nothing until it finished; the operator took it for a hang.
  verifies → 219/07 task05 (live).
- **Init's repeat dry run, fixed.** It still listed "file 1 linked project(s) under initiative"
  for 00, because a dry run looks no initiative up and compared IDs. It now compares the name as
  well, and the F-06 init case asserts a repeat dry run adopts nothing (4 suites green, record
  `20261206T193828158Z-04c65f1c9dde-47139`). Live, the repeat dry run lists nothing to adopt.
- **219/09 E1, partly (read-only).** `aof work board publish --dry-run` plans `verify` for 00 and
  00/00–00/07 by their board IDs and creates nothing. `aof work board pull --check` names 19
  board-held documents that differ: 00's ARCHITECTURE, DESIGN, REGRESSION, RESEARCH, SECURITY, SPEC,
  STATE and VERIFICATION; the nine STORY.md files; 00/00's OUTCOME and RETROSPECTIVE; and 00/01's
  OUTCOME. No verb previews the 21 task sub-issues or the diagrams, because `board push` has no dry
  run. The initiative and the Repo label were added by init, as the operator decided (F-06), not by
  publish. 00/07's OUTCOME.md and RETROSPECTIVE.md are still deleted in software-factory's working
  tree, so a push would not carry them.

- **219/09 E2 (the operator, 2026-12-06).** 00/07's OUTCOME.md and RETROSPECTIVE.md were restored
  with `git checkout` first. `aof work board publish` verified all nine under their 2026-12-05 IDs
  ("Published 0 item(s) anew; every item is verified on the board"). `aof work board push` pushed
  21 documents and 21 task files, as listed in its output. Read back: project 00's overview (4,856
  characters) and its seven record documents (ARCHITECTURE, DESIGN, REGRESSION, RESEARCH,
  SECURITY, STATE, VERIFICATION); 8 story issues, each with a description; and 21 sub-issues
  carrying the Repo label, **all in Todo** (F-09). Milestone 00 embeds no diagram and holds no SVG,
  so no upload was made. E2 passes for the IDs, the sub-issues and the documents, and fails for the
  task states. verifies → 219/09 task00 E2, in part.
- **219/09 E4 fails.** `aof work board pull --check`, run straight after the push, names every
  pushed document as different (F-08). Nothing was pulled.

- **F-08 fixed (the operator chose option 1: wiki/work stays as AOF writes it).** Each document
  base now keeps the board's read-back beside wiki/work's text, and pull, push, the check, resync and
  archive resolve from both (ADR-007 amendment). Four new cases (219/06 task 06), run with the
  recorded workspace restyling text as Linear does: every measured rewrite reads the same in AOF's
  terms, a restyling board reads as in sync after a push, a teammate's edit arrives in AOF's style,
  and a base from before the fix is adopted without a write. The three CLI cases fail on the sync
  as it was before the fix and pass on the new one. The style mapping was built from software-factory's real
  documents in read-only rounds: every pushed document differing after the push, then 9, then 3, then 1, then
  none.
- **The suites, after F-08 and F-09.** One run of the 11 suites that reach the document sync (the
  four board suites, the store suite, the golden work-stream lanes, FF-21904, the boundary and journal
  controls, and the import and runtime-audit censuses): green, no failure (record
  `20261206T202548102Z-3403bdd2aecb-62201`, 28m56s). F-09's own run was green before it (record
  `20261206T194957953Z-2569dd8dfe07-54919`).
- **219/09 E4 passes live, read-only.** `aof work board pull --check` in software-factory: "The
  board and wiki/work hold the same documents for every linked item." (exit 0). Nothing was pulled
  or pushed.

- **The suites, after F-05.** The 8 suites that drive the Linear template's adapter, and the template
  and boundary controls: green, no failure (record `20261206T210654396Z-16046ad1fa1e-44747`, 18m55s).
- **219/09 E2 completed, and E3's push (the operator, 2026-12-06).** The first push after F-08 stopped on
  Linear's hourly budget (F-05) with 26 of 30 bases read back, no conflict and no write in doubt. Its
  write claim adopted the old journal under the identity name (`3474fa9f…` became `699f367d…`, 30
  links), which is F-06's fix working live. After F-05's fix, `aof work board push` answered "Nothing
  to push: every linked item is in step with the board." Read back: all 21 sub-issues are **Done**,
  and every one of the 30 bases holds the board's read-back. E2 passes: the nine IDs are unchanged,
  21 sub-issues follow their ticks, and every document was pushed. verifies → 219/09 task00 E2, and
  E3 for the push.

- **219/09 E3 passes (the operator, 2026-12-06).** A second `aof work board publish` verified all nine
  under the same IDs, "Published 0 item(s) anew". The push before it answered "Nothing to push".
  Neither created or wrote anything. verifies → 219/09 task00 E3.
- **219/09 E4 passes**, again after the push: `aof work board pull --check` names no difference.
  verifies → 219/09 task01 E4.
- **219/09 E5 passes (the operator, 2026-12-06).** The operator added a sentence to 00/02's user
  story on VoiceVox, then ran `aof work board pull 00/02`: "00/02 STORY.md → wiki/work". `git diff`
  shows one line changed, the user story's last line, which gained exactly that sentence. Every other
  byte is as AOF wrote it, and the check then named no difference. The scenario says "a run starts
  on 00/02"; run start makes the same pull (219/06 E10), and the pull verb was run directly.
  verifies → 219/09 task01 E5.
- **219/06 task04, in part, from software-factory's push.** Every call the app made was accepted:
  project content, project documents (`documentCreate`, `documentUpdate`), story descriptions, and
  the 21 task sub-issues and their states. Linear refused none. The largest document accepted is
  00's STATE.md, 20,287 characters as stored. Milestone 00 embeds no diagram, so no upload was made,
  and how Linear shows an uploaded SVG is still unmeasured.

### 2026-12-06 · the regression gate · product owner (inline)

- **The pre-gate arch sweep.** All 569 controls under `test/arch` ran, as one named run (record
  `20261206T212626806Z-4059e003f9f8-68731`), and four were red. 219's stories had not run these:
  a second Gherkin parse in `board-publication.mjs` (now `parseFeature`), the result field
  `archived` read as an item's flag (now destructured as `landed`), and a `tasks/` listing with no
  recorded keeper (now the seventh). The fourth was 221's empty catch in `model-ask.mjs`, an
  unreadable answer that now returns `MODEL_ASK.unreadable`; behaviour is unchanged. The runtime
  audit was restamped for both edited sources. The targeted run is green (record
  `20261206T213049445Z-3abced22ab9f-90212`), committed as `6d6ff1be`.
- **Gate run 1 is red, on two controls 219/06 left stale** (`6d6ff1be`, 84.6 min, 16,870 cases in
  262 units, the row in REGRESSION.md). `site-build/01` found `ajv` and `js-yaml` in the site
  builder's closure. 219/06's `boardDocuments` imports `board-definition.mjs` lazily from
  `work-item-store.mjs`, and the walk already skips that file's lazy `board-store.mjs` import for
  the same reason: both load only for a workspace that declares a board. `work-ui-verb-rename/00`
  allowed `aof work board init|publish|access|resync` and not 219/06's `pull` and `push`. Both
  controls were fixed and their suites pass (record `20261206T225729880Z-97f90e2b9d56-40163`),
  committed as `572f7073`. The 9 units that ran red in the pool but green alone (172/00's session
  idle clock, audit-spawn/03, FF-7706 and others) are load timing in suites 219 did not touch.
  They do not fail the row.
- **Gate run 2 was stopped by the operator's decision (2026-12-06): no more gate runs.** It had
  started at `7a83fdb6` in a clean worktree, since another session's untracked `222` folder made
  the main checkout dirty. No row was written. Milestone 219 is therefore accepted, when its
  stories are, on `--gate-override`, whose row cites run 1 and the two fixed controls.
- **219/03 task00's unit limit, measured in gate run 1.** `test/golden/work-stream.test.mjs` ran in
  28 chunks, 3,589 s summed. The Linear lane's cases (180 named for Linear) fell in 9 of those
  chunks. The longest chunk took 447.9 s, and the rest took 2.6–390.1 s, so none comes near the
  45-minute unit limit. verifies → 219/03 task00 "The extra lane stays inside the gate's unit limit".

### 2026-12-06 · the live probe (the operator) · product owner (inline)

The operator ran a scratchpad probe in software-factory. It made throwaway items on team VOI, named
"AOF probe …" and carrying no Repo label, so no AOF workspace read them. Its first run stopped on
"Query too complex" in the probe's own team read, which left `teams` at its default page of 50 with
250 labels each. That read was narrowed to one team, before anything was created.

- **219/01 task04 A1 is measured.** An issue's title, state, parent, project and label each
  advance its `updatedAt`. Its sort order does not. A `blocks` relation advances the blocked issue
  and not the blocking one. A project dependency does not advance the dependent project. The
  table is in 219/01 VERIFICATION. The revision rule holds on every read, so the write guard sees
  each of these. The poll misses one: a project dependency (F-11). verifies → 219/01 task04 (A1).
- **219/06 task04, the size limits.** A project document of 200,000 characters was accepted.
  400,000 was refused with "Argument Validation Error", and 50,000 and 100,000 were accepted
  before both. The limit lies between 200,000 and 400,000 characters. The largest description
  accepted is software-factory's 00/00 STORY.md, 5,478 characters, from its push; no description
  was refused. The largest document in a wiki/work is far below either. verifies → 219/06 task04
  (size limit).
- **219/06 task04, the SVG.** The probe uploaded an SVG through Linear's file upload and embedded it
  in a project document. Linear placed it as an inline image, with its own image toolbar (copy,
  crop, full screen), read from the page's accessibility tree.
- **219/06 task04: the SVG shows inline (verifier, 2026-12-06, in the browser).** A second probe
  document held only the image (`--svg`). Linear stored its Markdown unchanged, and the document page
  drew the blue 240×80 box with "AOF probe SVG" in it, seen in a screenshot. Opened directly, the
  upload URL downloads the file rather than showing it, which the document does not depend on. So
  the template keeps pushing SVGs, and no PNG fallback is needed. The probe's project and document
  were deleted after. verifies → 219/06 task04 (SVG display).

### 2026-12-07 · 219/03 E7, live on VoiceVox · verifier (inline)

The verifier ran E7 in a scratch project (`aof-verify-e7`, one milestone and two stories) on team
VOI, and played the teammate in the operator's browser session. Each Linear request was logged
with its operation, start and duration by a fetch wrapper, which logged no header or body. Times
are UTC.

- **Init and publish.** `aof work board init linear --set board.team=VOI` kept 21 statuses and
  labels, and created "Repo/aof-verify-e7" for issues and projects. The publish created project 00
  (`11cd6a20-86c8-4f82-bfc4-5bc13b87a05a`) and story 00/00 (VOI-37,
  `97b64804-cbb3-4ee1-a2fe-d70b7d4a7cd5`), both verified.
- **A status change.** `status 00/00 in-progress` wrote one `AofIssueUpdate`. From the start of the
  read before it to the acknowledgement took 369 ms.
- **A teammate's edit before a write.** VOI-37 was retitled in Linear, where the history names the
  operator, not the app. `status 00/00 in-review` stopped with no write: "changed on the board at
  revision 1796601022295". `aof work board resync 00/00` restored AOF's title at revision
  1796601039862, and the same status change then wrote. Read to acknowledgement: 271 ms and 192 ms.
- **A write that never left, then a teammate's edit (F-12).** The logger held the next write for
  45 s. That outlasted the transport's 30 s deadline, so the request was aborted before it was sent.
  VOI-37 was retitled during the hold. AOF answered "Board update pending … Retry the same status
  change", and every retry gave the same answer with no request sent, while resync answered "no
  recorded board conflict". After F-12's fix, the retry stopped for resync at revision
  1796601071016, resync restored AOF's values (1796602027534), and the status change wrote. Read to
  acknowledgement: 196 ms and 201 ms.
- **A teammate's edit during a write.** A second story, 00/01 (VOI-38,
  `c3c18c15-6e35-40d1-853b-d6999551806d`), was published and polled once, which set the cursor. The
  logger then held its status write for 20 s, inside the deadline, and VOI-38 was retitled during the
  hold. The write was sent without a precondition and overwrote the title (ADR-002: a compare board
  cannot refuse it). One poll, as the daemon runs it, then reported 00/01 as a conflict at revision
  1796602167515. The next status change stopped. Resync settled it, and the status change wrote.
- **Without a poll cursor, an overwrite is not caught.** The same mid-write edit on 00/00, before
  this project had ever been polled, was overwritten and not reported: that first poll only sets
  the cursor. This is ADR-002 as designed: the daemon's poll is what catches an overwritten edit,
  and a project without a running daemon gets no such check.
- **Cleanup.** Both issues, the project and both "Repo/aof-verify-e7" labels were deleted from
  VoiceVox.

verifies → 219/03 task03 E7.

### 2026-12-07 · 219/03 E8, the daemons' board access · verifier (inline)

The operator restarted the desktop app. Both daemons run the installed payload
(`d3ad2479+dirty.20261207T001143`, `aof mesh ui` and `aof mesh serve --serve`). The preflight's
board-access row probes each workspace registered in `~/.aof/mesh/workspaces` that selects a board.
software-factory is not one of the six registered there, so the restart had no board workspace to
probe. The verifier ran the row's own probe by hand: the installed aof's `work board access` in
software-factory, under the LaunchAgent's PATH with only `HOME`, `USER` and `LOGNAME` set
(`env -i`). It answered "Board access verified for .aof/boards/linear/board.yaml" (exit 0).
verifies → 219/03 task03 E8.

### Owed

As of 2026-12-07.

- **219/09 E6, the operator's `@uat`,** once software-factory's milestone 00 is accepted: `aof work
  archive 00`, then the sign-off that the team works from VoiceVox. E7 (nothing deleted before then)
  holds today and is read again at E6.

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F-01 | 219/04 task02's "arms board poll" cases (`packages/mesh/test/projections.test.mjs`) waited a fixed 150 ms for the first poll. The control case failed once under suite load at verify and passed 5/5 alone. | defect (test) | low | non-blocker, fixed in this verify: armed cases wait for the poll with a 5 s deadline, and absence cases keep the fixed window. Recall: the same class as m54/F-54-01-1 and m96/F-96-H, in a different place, so a distinct incident. | verifier | fixed: 19/19 under load |
| F-02 | 219/03 E9: publication stopped at 00/03 with `work-board-values-unverified` and advised a rerun, but an uncertain entry whose read-back differs is never written again, so no rerun could have recovered it. Root cause of the difference: Linear ignores a create's `sortOrder` (A2). | defect | medium | Fixed in this verify: the adapter sets `sortOrder` by update after each create, the fake Linear ignores a create's `sortOrder`, and a lost create found with other values is adopted and written again. | verifier | fixed |
| F-03 | `aof work find 00` and `aof work list` in software-factory refuse with "The board returned multiple items for ref undefined" (`work-board-ambiguous-ref`). Team VOI holds four issues AOF never created, none with a ref in its title. The adapter reports each one faulted with a missing ref (219/01 E8), and `makeSnapshot` (`packages/work/src/store/board-store.mjs`) adds every unlinked row as a stream item keyed by its ref, so two undefined refs collide. The code is at HEAD, not introduced by 07/08. | defect | high | blocker: every work verb stops once a team holds two issues of its own, which is the normal case once the team works from Linear (219/09). New `@bug` task 219/07 task 04. Recall: no prior finding with this cause (F-87-A, m129 F-07, F-78-K are about other refs), so a distinct incident. | 219/07 task 04 | fixed: `makeSnapshot` skips an unlinked row with no ref. Case red without the fix (`work-board-ambiguous-ref`), green with it; `aof work find 00` and `list` answer live in software-factory |
| F-04 | Every live poll after the first fails: "Linear answered HTTP 400: Unknown argument \"filter\" on field \"Query.issueRelations\"". The change feed asked for the relations updated since its cursor, and Linear's `issueRelations` takes no filter (introspected: `before, after, first, last, includeArchived, orderBy`). The recorded workspace accepted the filter. So no daemon poll on a Linear board ever completed: a teammate's edit and an overwritten edit were never caught live (ADR-002). | defect | high | blocker: the poll is how ADR-002 catches an edit AOF overwrote. Fixed in this verify: the feed reads `issueRelations(orderBy: updatedAt)`, measured newest first, and pages back only to its cursor; the fake refuses a filter with Linear's 400 and answers newest first. New `@bug` task 219/01 task 05. Recall: no prior finding with this cause (m70 F-21/F-28, m126 F-29, F-69-V20), so a distinct incident. It is the same class as 219/05's "Query too complex" (219/05 R1): the recording accepts what Linear refuses. | 219/01 task 05 | fixed: the live poll answers (4 requests, 10,305 points, coverage true) |
| F-05 | A projects page costs exactly 10,000 complexity points, Linear's per-query limit, because its nested `labels` and `relations` lists default to 50 nodes for each of 50 projects. One more nested field would make every project read refused as "Query too complex". It also makes a guarded write's reads cost about 20,500 points (two projects pages), so about 97 writes an hour exhaust the app's 2,000,000-point budget on a node that also polls. | risk | high | Re-triaged as a blocker at 2026-12-06 20:46: software-factory's second `aof work board push` stopped with "Linear answered HTTP 429: Rate limit exceeded. Only 2000000 complexity points are allowed per 1 hour" (62,809 points left, refilled over the hour). The cost was in reads by ID, which asked for pages of 50 and so paid 10,000 per projects query for a single item. Fixed: a read by ID asks for as many rows as it names (item reads, document reads), and the access probe for one row. Measured live: a by-ID read of 00/02 costs about 1,080 points, down from 20,477, and a document read 135. The full-page projects read (10,000) that ranks a project among its siblings remains, as does the poll's. New case `219/01 task02 F-05`. | 219/01 task 02 | fixed |
| F-06 | After `aof work board init linear --set board.initiative=software-factory` (the operator, 2026-12-06), `aof work board publish --dry-run` in software-factory plans to **create** all nine items published on 2026-12-05. Two causes. (a) The link journal's file is named by a hash of the manifest path and the definition's whole `board:` block (`packages/work/src/store/board-links.mjs:22`). Init added `repo` and `initiative`, so the hash moved from `3474fa9f…` to `095544ae…`, and the workspace reads an empty journal while its nine links stay in the old file. (b) With `board.repo` set, every read asks for the Repo label, which no item published before 219/07 carries, so the filtered read returns 0 items. 219/07 E9 reads that as missing, and work stops. 219/09 E1 expects the same nine to be verified and labelled. | defect | high | blocker: a real publish would try to recreate every published item, and editing any `board:` value orphans a workspace's links. (b) is also a contract contradiction between 219/07 E9 and 219/09 E1 for items that predate the label, which the operator settles. Recall: m132 F-2 (an identity change with no invalidation) is the same class with a different cause, so a distinct incident. | 219/07 task 05 | fixed: the journal is named by the definition's `identity` and a legacy journal is adopted at the first claim; `board init` labels every linked item and files linked projects under the initiative (ADR-008 amendment). Both cases red without their fix. software-factory's publish dry run now plans `verify` for all nine |
| F-07 | `aof work board init linear` in software-factory ran for about two minutes and printed nothing until it finished, so the operator took it for a hang. Its calls include the 11 status descriptions Linear refuses, the reads of the linked items and the nine label adds; the time was not broken down. | usability | low | non-blocker: the run completed correctly. Init should say what it is doing while it waits on Linear. Deferred to the backlog. Recall: no prior finding with this cause (m72 F-72-AG, m53 F-16), so a distinct incident. | backlog | open |
| F-08 | Linear stores a description or document as rich text and writes it back as Markdown in its own style. Measured on project 00 right after the push: `-` bullets come back as `*`, `[x]` as `[X]`, a leading blank line is dropped, a bare URL becomes `[url](<url>)`, and a blank line is added after an HTML comment. Only SPEC.md matches once bullets and ticks are undone. So `aof work board pull --check` names every pushed document straight after the push, and a pull would rewrite wiki/work in Linear's style, including `* [X]` task lines. ADR-007 and 219/06 E6 rest on a byte-for-byte round trip. | defect (design) | high | blocker: 219/09 E4 fails, and a pull would reformat every board-held file. The fix is a design change to ADR-007, which the operator decides. The operator was told not to run `board pull` in software-factory. Recall: no prior finding. | 219/06 task 06 | fixed: bases keep the board's read-back, and a teammate's change arrives in AOF's style (ADR-007 amendment). software-factory's check now names no difference |
| F-09 | software-factory's push created all 21 task sub-issues in Todo, though every task is ticked. Its stories list tasks as AOF's STORY template writes them, ``- [x] `tasks/00_store.feature` — …``, and `storyTasks` (`packages/work/src/store/board-publication.mjs`) read a tick only from a Markdown link `(tasks/…feature)`, the form 219's own stories happen to use. | defect | high | blocker: every story written from the template would publish its tasks as not started. Fixed: a code-span task line counts too. New `@bug` task 219/06 task 05, red without the fix and green with it. Recall: m126 F-21 (boxes left unticked) is another cause, so a distinct incident. | 219/06 task 05 | fixed in code; software-factory's 21 sub-issues are still Todo until the next push |
| F-10 | 219/09 E1 asks the dry run to list the task sub-issues to create and the documents and diagrams to push. `aof work board publish --dry-run` lists items only, and `aof work board push` has no dry run, so the 21 sub-issues were not previewed before the push. `aof work board pull --check` named the documents. | gap | low | non-blocker: the push then did exactly what E2 expects, and the journal makes an interrupted push safe to repeat. A `--dry-run` on `board push` that lists the sub-issues, documents and uploads it would write is deferred to the backlog. Recall: no prior finding with this cause (m129 F-24, 219 F-06). | backlog | open |
| F-11 | A1, measured live: adding a project dependency does not advance the dependent project's `updatedAt`. The poll (`readChanges`, `packages/work/assets/boards/linear/adapter.mjs`) asks for projects updated after its cursor, so it never fetches that project, and a teammate's new or removed milestone dependency is not reported. The adapter's own note says a relation "still moves" the revision, which is true only for items the poll already fetched. Issue `blocks` relations are covered by the relations feed. The fake makes the same assumption as Linear, and no case has a teammate add a project dependency and then poll. | gap | medium | non-blocker: every read of the project computes the revision from its relations, so work verbs show the dependency, and the compare guard refuses AOF's next write to that project as moved (ADR-002). Only the daemon's notice is missed. The fix would page Linear's `projectRelations` the way F-04's feed pages `issueRelations`, and that query's shape is unmeasured (the F-04 lesson). Deferred to the backlog with a live probe of that query first. Recall: F-04 is the same lane with a different cause, so a distinct incident. | backlog | open |
| F-12 | 219/03 E7, live: a status write that never reached Linear (aborted at the transport's 30 s deadline) left 00/00 stuck. Every retry answered `work-board-values-unverified`, "Retry the same status change", with no request sent, and `aof work board resync 00/00` answered "no recorded board conflict". `reconcileBoardItem` (`packages/work/src/store/board-publication.mjs`) wrote an uncertain entry again only for a create (F-02). An update whose read-back differed was never written again, and never latched the conflict resync settles. A timeout, a 5xx or a dropped connection on any write leaves its item stuck, with or without a teammate's edit. | defect | high | blocker: one network failure wedges an item with no verb to clear it. Fixed in this verify: at the acknowledged revision nothing has moved, so the same intent is written again; past it, the move is classified, so a teammate's change stops the item for resync. The fake gains `failBefore`. New `@bug` task 219/01 task 07, its two cases red without the fix and green with it. Recall: F-02 is the same path for creates, fixed only there, so this completes it as a distinct incident. | 219/01 task 07 | fixed: live, the stuck item then stopped for resync, resynced and wrote (E7 above) |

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

**2026-12-06 · product owner (inline) · `aof:verify 219` (second pass).**

- **219/05 · accepted.** Every `@executable` scenario passes (record `20261206T163801376Z-f02206687804-67605`),
  FF-21903 passes with its red probe, and both `@manual` scenarios of task 05 passed live on
  VoiceVox on 2026-12-05. Its two open gaps (refreshing an installed template, the refine-close
  publication's name) are story shapes for the operator, not defects in what 05 delivered.
- **219/08 · accepted.** It has only `@executable` scenarios, and all pass in the same run. Its live
  use is 219/09's.
- **219/07 · declined, back to `in-progress`.** F-03 is a blocker in the shared snapshot that 07's
  rule ("each repo reads and writes only its own items") must hold, routed as task 04 (`@bug`).
  Its task03 is also owed.
- **219/01, 219/03, 219/06 · stay `in-review`.** Each `@executable` scenario passes. Their live
  evidence is owed (above), and it writes to VoiceVox, which waits on the operator. This is
  operator access and consent, not developer rework.
- **219/09 · stays `in-review`.** It is entirely live and cannot start until software-factory's
  template copy is refreshed and F-03 is fixed. E7's precondition holds today, apart from two
  deleted files in software-factory's own uncommitted tree (evidence above).
- **219 (milestone) · not accepted.** Five stories are open, F-03 is an open blocker, and no
  regression-gate row exists: the 219/07 and 219/08 work is uncommitted, so
  `aof work regression-gate 219` cannot run on a clean checkout.

**2026-12-06 · product owner (inline) · `aof:verify 219` (third pass).**

- **219/07 · back to `in-review`.** F-03 is fixed (task 04, red probe recorded) and checked live.
  Task 03, the real init on VoiceVox, is owed: the classifier refused it.
- **219/01 · stays `in-review`.** F-04 is fixed (task 05) and the live poll answers. A2–A5 are
  measured, and A1 is measured only for `sortOrder`. Accepting it waits on A1's test edits on VoiceVox.
- **219/03, 219/06 · stay `in-review`**, on the owed live runs above.
- **219/09 · stays `in-review`**, after 07 task03 and software-factory's milestone 00.
- **219 (milestone) · not accepted.** No blocker finding is open now (F-03 and F-04 are fixed; F-05
  is a deferred non-blocker), but five stories are open and no regression-gate row exists.

**2026-12-06 · product owner (inline) · `aof:verify 219` (fourth pass).**

- **219/07 · accepted.** Every task is done: task03 passed live, F-03 (task 04) and F-06 (task 05)
  are fixed with their red probes, and F-06's adoption ran live on VoiceVox. Its suites are green
  apart from the runtime-audit case that another session's 221 work holds red.
- **219/09 · stays `in-review`.** E1 passes in part (above). E2 and E3 are the operator's
  `board publish` and `board push` and their repeat. E4 and E5 follow, and E6 needs
  software-factory's milestone 00 accepted and the operator's sign-off.
- **219/01, 219/03, 219/06 · unchanged** (owed live runs, above).

**2026-12-06 · product owner (inline) · `aof:verify 219` (fifth pass).**

- **F-08, F-09 and F-05 fixed** (219/06 tasks 05 and 06, 219/01 task 06), each with a red probe,
  and checked live in software-factory. F-10 is a deferred non-blocker.
- **219/06 · stays `in-review`.** Its `@executable` scenarios pass, and software-factory's push
  evidences its live task apart from the SVG diagram (owed).
- **219/09 · stays `in-review`, waiting on the operator's sign-off.** E2, E3, E4 and E5 pass live,
  E1 in part (F-10), and E7 holds today. E6 is the `@uat` acceptance, which needs software-factory's
  milestone 00 accepted, then `aof work archive 00` and the operator's sign-off.
- **219/01, 219/03 · unchanged** (A1, E7 and E8 owed).
- **219 (milestone) · not accepted.** No blocker finding is open. Four stories are open (01, 03, 06,
  09), and the regression gate cannot run until the 219 work is committed.

**2026-12-06 · product owner (inline) · `aof:verify 219` (sixth pass).**

- **219/01 · accepted.** Every `@executable` scenario passes, A1–A5 are measured live, and
  FF-21901 passes. F-04 and F-05 are fixed. F-11 (a teammate's project dependency is not
  reported by the poll) is a medium non-blocker, deferred. It stands against rule R4's "every
  tracked change", so the story's OUTCOME names it as an open gap with its discharge condition.
- **219/03, 219/06 · unchanged** (E7, E8 and the SVG look owed).
- **219/09 · unchanged** (E6, the operator's sign-off).
- **219 (milestone) · not accepted.** Three stories are open (03, 06, 09). Gate run 1 was red on two
  controls that are now fixed. By the operator's decision there is no second run, and the milestone
  is accepted on `--gate-override`.

**2026-12-06 · product owner (inline) · `aof:verify 219` (seventh pass).**

- **219/06 · accepted.** Every `@executable` scenario passes. F-08 and F-09 are fixed (tasks 05 and
  06), and task 04 passed live: software-factory's push, the size limits, and an SVG that shows
  inline. The OUTCOME names two open gaps from its review: the unignored bases, and a renumbered
  story's sub-issues.
- **219 (milestone) · not accepted.** Two stories are open: 03 (E7, E8) and 09 (E6).

**2026-12-07 · product owner (inline) · `aof:verify 219` (eighth pass).**

- **219/03 E7 passes live** (above). It found F-12, a blocker, which is fixed and checked live. The
  fix is 219/01 task 07. 219/01 stays accepted: the task is fixed in this verify, its two cases
  and the 43 guarded-write work-stream cases pass by position, and the board suites and controls
  pass (record `20261207T000650594Z-7f05d5ed29a6-20341`).
- **219/03 · stays `in-review`** on E8 alone.
- **219/09 · unchanged** (E6).

**2026-12-07 · product owner (inline) · `aof:verify 219` (ninth pass).**

- **219/03 · accepted.** Every `@executable` scenario passes, and E7, E8 and E9 passed live. F-12,
  found by E7, is fixed. The OUTCOME names two open gaps: an edit overwritten before a workspace's
  first poll (recorded at review), and the preflight leaving out a board workspace this node does
  not have registered.
- **219 (milestone) · not accepted.** 219/09 is open on E6 alone: the operator's `@uat`, which
  cannot run until software-factory's milestone 00 is accepted.

**2026-12-07 · product owner (inline) · `aof:verify 219` (tenth pass).**

- **219/09 · accepted, with E6 carried as an open gap.** E1–E5 and E7 passed live on VoiceVox (E1
  in part, F-10). E6 is the operator's `@uat` sign-off after software-factory's milestone 00 is
  accepted and archived. The operator said 00 is still in progress (2026-12-07), so E6 cannot run,
  and 219 does not wait on another project's delivery. Task 02 stays unticked. 09's OUTCOME names
  E6 as an open gap, with its discharge condition, to be recorded here when 00 is accepted. 09
  writes no RETROSPECTIVE: its live run's lessons belong to the stories whose defects it found
  (06, 07, 01), and are in their retrospectives.
- **219 (milestone) · accepted** on `--gate-override`. Every story is done, no blocker finding is
  open, validate passes, and `aof work doctor 219` reports no unresolved control. Gate run 1
  (`6d6ff1be`) was red only on two stale controls, fixed at `572f7073` and green in a targeted run.
  The code changed after it (F-12, `d3ad2479`) was checked by targeted runs. The operator decided
  against a second 85-minute run (2026-12-06). The verify procedure keeps the override for an
  environment that cannot host the gate, so this is a recorded exception, not that case. OUTCOME
  names the green gate row as an open gap.
