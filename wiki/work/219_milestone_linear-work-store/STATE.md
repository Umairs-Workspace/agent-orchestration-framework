---
doc: state
---
# 219 · Linear work store — State

## Progress

- Framed 2026-12-04.
- 2026-12-04 — Refined into four stories. 00 generalises the definition and emulates the guard
  for a board that cannot refuse a stale write. 01 (the Linear example) and 02 (stream migration)
  then run in parallel. 03 proves both against recorded boards and a live Linear workspace.
  Contracts are next (`aof:refine 219/00` …).
- 2026-12-04 — Contracts authored for 00–04 (`aof:refine 219 --all`). Story 04 was added at the
  contract (below). Build order: 00, then 02 and 04 in parallel, then 01 (its definition declares
  04's key), then 03.
- 2026-12-04 — 219/00 built and reviewed (solo): every `@executable` scenario green, gate ladder
  clean. A `compare` board is read before each write to a linked item, writes go out unguarded
  and verified, and each acknowledged write keeps a write window the next poll judges foreign
  revisions against. Suites: `work-item-store.suite.mjs`, `work-stream.test.mjs` (both boards'
  209/05 replays unchanged, E11), the board arch controls and `yarn-installation`.
- 2026-12-04 — 219/02 built and reviewed (solo): `aof work publish-stream [--dry-run]` plans the
  live stream and the backlog in `board-migration.mjs` and publishes it through the journal.
  Promotion of a linked backlog item now updates its board item. FF-21902 landed with its red
  probe (VERIFICATION). Every census the verb moves was updated.
- 2026-12-04 — 219/04 built and reviewed (solo): a definition may declare `access: control`.
  The control node then refuses to assign that workspace's items to a worker
  (`assignment-board-control-only`, HTTP 409 on the fleet UI), a worker arms no board poll for it,
  and a worker's preflight names it without probing. The decision is `meshRole(...) === "worker"`,
  so a standalone node still polls and probes its own board.
- 2026-12-04 — 219/01 built and reviewed (solo): the Linear example under
  `test/golden/fixtures/work-stream/linear/` (definition, adapter, GraphQL transport, README),
  tested over a recorded workspace, with every `@executable` scenario green. FF-21901 covers Linear,
  and its red probe is recorded. The three `@manual` live-evidence scenarios (A1–A5) are owed. No
  Linear workspace or OAuth app exists yet (01 VERIFICATION), so they wait on the operator.
- 2026-12-04 — 219/03 built and reviewed (solo), its three `@executable` tasks green. The 150
  accepted captures replay over a recorded Linear workspace that persists between CLI processes
  (`linear-board.mjs`), as a third board lane beside Azure and alternate. That lane ran 4m22s alone.
  The loop stops on an edit seen before the write and on one AOF overwrote, and resumes after
  resync. `publish-stream` previews, resumes and repeats on the recorded Linear and Azure boards.
  Task 03 (live Linear) and task 00's gate measurement are `@manual` and owed.

- 2026-12-04 — `aof:verify 219`: 219/00, 219/02 and 219/04 accepted. 219/01 and 219/03 stay
  in-review, each `@executable` scenario green, with their live Linear evidence owed (VERIFICATION
  `### Owed`). F-01, a fixed-window poll wait in 219/04's native test, was fixed in the verify. The
  milestone waits on the operator's Linear workspace and OAuth app, then a commit and
  `aof work regression-gate 219`.
- 2026-12-05 — 219/05 added and refined (operator, after setting software-factory up on Linear by
  hand), then built solo. `aof work board init <template>` installs a shipped template from
  `@aof/work`'s `assets/boards/`, signs the node in, picks the team and prepares the board through
  the template's `setup` capability. The board verbs are grouped as `aof work board publish |
  access | resync`, and `board-access` and `resync-board` remain as aliases. The Linear template's
  type labels are the "Work type" group (Epic, Story, Task, Chore, Research, Acceptance, Prototype).
  FF-21903 landed with its red probe. Task 05 (the live run on VoiceVox) is the operator's.

- 2026-12-05 — 219/06–09 refined (solo, `aof:refine 219/06-08`). The completion story was
  inserted at 08, so software-factory's migration moved to 09. ADR-007 (a board may hold the
  documents) and ADR-008 (initiative per product, Repo label) were added at the contract, and
  FF-21904 was declared `pending`. Build order: 06, then 07 and 08 (07 after 06 because both write
  the Linear adapter), then 09, the operator's live run.

## Notes & decisions in flight

- Follows 209 (Azure DevOps). Linear is the second worked example of a project-owned board
  definition, so no Linear-specific code may land in AOF (FF-20901, broadened as FF-21901).
- 2026-12-04 (operator): the milestone also delivers an `aof work` command that migrates a local
  stream onto whatever board the workspace selects, not only Linear. This discharges 209's deferred
  "migrate an existing file-based stream" item.
- 2026-12-04 (operator): Linear auth goes through a Linear OAuth app, not a personal API key.
- 2026-12-04 (refine) — the open unknowns, as settled in RESEARCH and ARCHITECTURE:
  - Linear has no conditional update. Under `guard: compare`, AOF reads and compares before
    writing, verifies after, and latches a `foreign` change seen afterwards (ADR-002).
  - The change feed is `updatedAt`-filtered issues and projects plus issue history. The poll
    interval is set from measurement A3, and is 30 s until then (ADR-003).
  - The OAuth app uses the client-credentials grant, with one token per node (ADR-004). This
    choice puts the app's secret on each node, and the operator should confirm it at review.
  - Mapping: top-level items become projects, nested items become issues, and type is a label
    (ADR-003).
  - Archived items stay out of migration (SPEC). A dependency on one is reported by the dry run,
    and 02's example map asks what it does to the item.
- 2026-12-04 (operator, at the contract) — the four business questions the example maps raised:
  - 219/01 Q1: the client-credentials grant is accepted for **control nodes only**. Mesh worker
    nodes never hold the Linear app's secret. This settles ADR-004's open confirmation.
  - 219/01 Q6: so Linear-board items run on control nodes only in this milestone. Dispatch never
    sends one to a worker, and workers never poll or write that board. ADR-001 and ADR-004 carry
    the amendment, and story 04 owns the generic `access: control` key and its three mesh doors.
  - 219/02 Q1: a dependency the board cannot carry, whether on an archived item outside the set or
    a Linear story-to-milestone pair, is published without it and listed as left off.
  - 219/03 Q1: the operator names the real project to migrate at the live run.
- Deferred (219/01 Q6): routing a mesh worker's board reads and writes through the control node,
  so that a control-only board's items can run on workers. A later item of its own.
- 2026-12-04 (contract) — ADR-002's "a foreign change newer than the acknowledged revision" is
  made precise in 219/00 (EXAMPLES Q1, PLAN). An overwritten edit falls between the revision AOF
  read before its write and the revision it then acknowledged, and it latches whatever the board
  shows. A change after the acknowledged revision is judged by its values, as on Azure (209/03).
  Ratified in that contract. ADR-002 itself is not reopened.
- Before 219/01's `@manual` evidence and 219/03's live runs, the operator supplies a Linear
  workspace and team, and an OAuth app with client credentials switched on. Its client ID and
  secret go in `~/.aof/credentials/linear.json` (mode 0600) on this control node.
- Diagram not drawn: `diagram-generator-missing` (ADR-002's brief is kept).
- 2026-12-05 (operator, at 219/06's contract):
  - Q1: wiki/work's working state may be committed while an item is in flight, as long as what
    Linear holds is deleted when the milestone completes. Story 08 makes archive do that.
  - Q2: when a teammate and a phase change the same lines of a document, the push stops that
    document, latches a document conflict and keeps both texts. The operator settles it and resyncs.
  - Q3, after discussion: task files and their content go on Linear (each task a sub-issue whose
    state follows its tick), and so do the ADR diagrams as SVGs. Mocks and their HTML, diagram
    sources, observability, run records, feedback and TESTING.md stay in wiki/work.
  - Facts found at the contract: archive was refused on every board; a Linear update replaced every
    label on the item, and a dependency write deleted relations it did not ask for. 07 fixes both.
- The derive proposal has no CLI face, so read and write sets were drawn from `aof graph impact`
  and the 209 stories' declarations (ARCHITECTURE, Story boundaries).

- **2026-12-05 · scope amended by the operator.** The board is the document home: specs, records,
  acceptance criteria and task scenarios live on Linear, and nothing stays in `wiki/work`. The SPEC
  had ruled moving documents out of scope, and that was never questioned before software-factory
  was published, which left half the work on Linear and half on disk. The operator also asked for
  Linear's layout to be researched rather than assumed (RESEARCH, "How Linear lays out work").
  Added 219/06 (documents on the board), 219/07 (initiative per product, Repo label) and 219/08
  (software-factory on Linear alone). 219 stays open until they pass live on VoiceVox.

- 219/06 · build decisions (2026-12-05, run `20261205T193518553Z-0001`):
  - The `aof` block carries the file's whole frontmatter, verbatim, not only the keys Linear has
    no field for. That is what makes the pull byte-identical with no local file to restore from
    (E6). Title and status still reach Linear's own fields through publication.
  - A pull restores a board-held file missing from wiki/work. The board is the copy, and story 08
    clears wiki/work at completion. A push never deletes a board document whose file is gone.
  - A task's board key is derived from its story's key and its number, so it needs no file of its
    own and a lost create is found by it. A task's document conflict latches on its story, which is
    the ref `board resync` settles. A task's tracked-value conflict resyncs by the task's ref.
  - A latch that names only documents carries `tracked: false`. It stops the item like any
    conflict, with code `work-board-document-conflict`. A later tracked latch keeps its documents.
  - The run reactors sit after the status reactors (`advance-status`, then the pull; `rollback-status`,
    then the push), and carry an `applies` predicate, so a workspace whose documents live in the
    repository journals no step. A push that meets a poll's claim retries five times.
  - The template's adapter is handed `{ name, body, frontmatter }` per document and composes the
    description itself: STORY.md's body, `## Example map`, EXAMPLES.md, then the aof block.

## Feedback (for retro)

- 219/00 · declared read set incomplete: `test/golden/fixtures/work-stream/file-adapter.mjs`
  (`selectBoard`, used to load the shipped Azure and alternate definitions for E1) and
  ARCHITECTURE `## Fitness functions` (read at review to check FF-21902 still holds; it does).
- 219/00 · declared write set incomplete: `test/golden/fixtures/work-stream/board-adapter.mjs`.
  The recorded Azure transport's request log now names a batch read's IDs and a write's guarding
  revision, so E11 can tell shared execution's one-item read from 209's whole-board snapshot.
  No baseline holds that log.
- 219/00 · E11 is judged at shared execution's single-item read (`readItems({ ids: [id] })`).
  Before an Azure write the CLI's snapshot still reads the whole board, and the adapter's own
  relation lookup inside `applyChanges` still GETs the item. Both are 209 behaviour and unchanged.
  A store-level twin pins the exact order: one write carrying the expected revision, then the readback.
- 219/00 · the 209/03 E12 test asserted the "recycle bin" wording. It now asserts the
  provider-neutral wording this story's E12 requires.
- 219/00 review close, `fixed`: the poll's per-item feed record shadowed the journal snapshot
  `seen` (renamed `fed`); the `foreign` accumulator was rewritten without spread-conditionals; the
  store suite's `orchard` cleanup now retries, since an armed observation's first poll can still
  be writing the journal when a test removes the project.
- 219/00 review close, recorded: (a) on a definition that fails to load, `observe` now reports
  `work-board-poll` once and arms no timer, where it used to report on every tick. The store
  caches the rejected load either way, so no tick could recover. (b) After a feed coverage loss the
  poll re-reads from `{}`, and judges write windows only against what that reply reports. What a
  Linear feed returns there is 219/01's to define. (c) Write windows are capped at the last 16
  per item. A window is dropped once the feed reports a revision past it.

- 219/02 · the near-miss recall ran after the build, not before it. The procedure asks for it
  first. All five lines were judged against the finished build: four honoured, one irrelevant.
- 219/02 · the `dryRun` input shape, decided here for 219/01 to implement. Each change carries
  the values `applyChanges` would get. Its `parentId` and `dependsIds` name the planned change they
  point at by its `key` (the item's ref), because an item not yet created has no board ID. The
  answer is per key: `{ key, representable, reason?, refused?: [{ relation: "depends", key, reason }] }`.
  A refused `depends` relation is left off. `representable: false` refuses the run like an
  unmapped type.
- 219/02 · E6 is exercised on chore 18 depending on milestone 17, not on story 17/01 depending on
  milestone 16. A story's bare `depends:` names a sibling (`16` is read as `17/16`), so no local
  story can name a milestone. The fixture board's dry run refuses what Linear also cannot carry:
  an issue (chore) that depends on a project (milestone).
- 219/02 · `--next-item` cannot know beforehand which backlog item it will promote. On a board, a
  stop recorded on any linked backlog item therefore refuses it. A named promotion checks only its own item.
- 219/02 · declared read and write sets incomplete. Written outside `files:`:
  `test/arch/work/acd-board-provider-boundary.test.mjs` (task 04's "the verb holds no provider
  code" case), `test/arch/work/acd-number-null-safe.test.mjs` (FF-12702 inventory: the planner
  reads `.number`, null-guarded), `scripts/workspace-runtime-audit.json` (board-definition's
  source digest, stale since 219/00), `packages/core/test/application.test.mjs` (in `files:`,
  native: run with `node --test`, 2/2). `packages/work/package.json` needed no change: both new
  modules are lazy in-package imports.
- 219/00 · its suite choice missed `test/bundle/core-workspace.test.mjs`. The runtime audit
  digests `board-definition.mjs` whole, so 219/00's edit left the audit stale. Repaired in 219/02.
- Pre-existing red, not this milestone's: `workspace-boundaries/all actual owners are scanned and
  every owned array case is registered exactly once` (`test/bundle/core-workspace.test.mjs`)
  reports `packages/work/src/audit/census.mjs` as an unaudited, stale child-process entry. Its
  inputs (`census.mjs`, the audit JSON, `scripts/workspace-boundaries.mjs`) are byte-identical to HEAD.
- 219/02 review close, `fixed`: the human render of `publish-stream` named a left-off item without
  saying it was a dependency, and printed no header or summary. It now says "dependency on 12
  left off: 12 is archived", says a dry run wrote nothing and what to run next, and ends a real
  run with how many items were published anew or where it stopped.

- 219/04 · the near-miss recall again ran after the build, not before it. Of its four lines,
  two were honoured and two were irrelevant.
- 219/04 · "is this node the control" uses `meshRole(config, nodeId) === "worker"`, not the
  registry's `isControlNode`. `isControlNode` answers false for a standalone node (no
  `mesh.relay.controlNode`), which would have stopped a single-node mesh from polling or probing
  its own control-only board.
- 219/04 · E6 runs over the fixture's own board with no `access` key, not over the Azure example,
  which reads through a recorded transport. That the Azure example answers `any` is pinned by task 00 E2.
- 219/04 · declared write set incomplete: `test/support/mesh-assign-fixture.mjs` (a `selectBoard`
  helper the assignment and UI cases share), `test/bundle/yarn-installation.test.mjs` (mesh
  `assignment.mjs` now imports `node:path`), `scripts/workspace-runtime-audit.json` (source
  digests of `desktop-preflight.mjs` and `board-definition.mjs`), `packages/work/src/store/board-store.mjs`
  (`readBoardAccess`). The access read goes through `board-store.mjs` so that the site builder's
  one carve-out, `work-item-store.mjs` to `./board-store.mjs`, still covers it, and its closure
  never reaches `ajv` or `js-yaml`.
- 219/02 · FF-12706 (`test/arch/work/acd-next-walkers-exclude-archived.test.mjs`) was missed by
  02's suite choice and caught at 04. `board-migration.mjs` filtered on `archived` outside the one
  predicate. It now selects `isLiveStreamRow(item) || item.number == null`, and reads "archived" as
  a numbered row that is not live.
- 219/04 review close, `fixed`: the worker skip line in the board-access row said "No board was
  probed. Not probed on this worker: …". It now reads "orchard keeps its tracking on a board only
  control nodes may reach, so this worker does not probe it.", and is plural for several workspaces.
- 219/04 review close, recorded: the launcher's hand-off of its role to `createWorkItemObservations`
  (one destructure and one option in `launcher.mjs`) has no test of its own. The registry's
  behaviour for each role is covered, driven directly with `nodeRole`.

- 219/01 · the near-miss recall again ran after the build. One line honoured (m71: by-ID reads
  fetch the refs of related items outside the set, and report `missingIds`), one irrelevant.
- 219/01 · decisions taken in the build. Statuses map as "<issue state> / <project status>"
  strings the adapter interprets (ADR-001: mapping values stay adapter strings). The team, label
  group and backlog name are `board.team`, `board.labelGroup` and `board.backlog`. The feed cursor
  is an ISO high-water mark, queried with a 60 s overlap and deduplicated by revision. A relation
  change is found through `issueRelations` and its dependent issue. The `dryRun` export is
  `previewChanges`.
- 219/01 · the guarded-update scenario ("the read before the write and the readback after it are
  the only other requests") is asserted over the requests that touch the linked item. The status
  verb's whole-board snapshot read precedes the guard and is 209's, as in 219/00's E11.
- 219/01 review close, recorded: rank comes from relative `sortOrder` (A2), so a by-ID read also
  reads the item's siblings, and for a project that is every project in the team. A guarded write
  therefore costs several listings. A3's measurement (owed) decides whether the poll interval and
  the per-write cost fit the hourly budget. Until then this is recorded, not changed.
- 219/01 · the GraphQL documents are tested against the recorded workspace only. The first live run
  confirms them (01 VERIFICATION).

- 219/03 · the near-miss recall again ran after the build. Two lines were honoured (m209/05:
  the public-verb replay finds store defects, and it did; m203/01: every golden suite reaching the
  changed `file-adapter.mjs` was run). Two were irrelevant.
- 219/03 · found by the conformance build and fixed in it:
  (a) the persisted recorded workspace saved the fake server's expected client secret and the
  minted token values. It now persists only whether the secret was rotated, and SHA-256 digests of
  tokens. The "carries no credential" case caught it.
  (b) `publish-stream`'s link action (219/02's `board-migration.mjs`). Linear's create is several
  requests (the item, then its relations), so an outage part-way left an item found by its key
  without its relations, stuck behind 209's "never rewrite an uncertain create" rule. A link now
  adopts the found item's ID, revision and values as acknowledged, clears the uncertain intent and
  reconciles to the desired values, which is a guarded update. The board key proves the item is
  AOF's own create. Refine-close publication keeps 209's rule unchanged.
  (c) the recorded workspace's "between" edit now lands only after a read that names its item by
  ID. A whole-board snapshot read is not AOF's read before a write.
- 219/03 · E6 is exercised as a top-level item (spike 12) depending on a story (10/00), not as a
  story depending on a milestone. No local story can name a milestone, as in 219/02 E6.
- 219/03 review close, recorded (handed back as a story shape, `story (operator)`): an edit AOF's
  write overwrites before a workspace's very first poll is never judged. That poll has no cursor
  and reports no feed rows, so the write window is never checked, and the next cursor starts after
  it. A running daemon polls before work starts, as the loop cases prime it. The remedy, seeding the
  feed position at publication or judging windows on a compare-all poll, needs new criteria.

- 219/03 · its run was minted only at the close, after the build, not before any code as the
  procedure asks. The status move to in-review was refused because the story was still `not-started`,
  which is how the miss was found. The run is attributed to the same session that built it.

- 219/05 · near-miss recall taken before the build this time. All five lines honoured: the new
  verbs moved the command censuses (m150/R1, m41/R3, m168/02/R1), and the declared reads were
  short (m215/R2, below). m132/R4's rename reach applied to the dispatch message the first sed
  missed.
- 219/05 · declared write set incomplete: `scripts/sea-asset-manifest.mjs` (@aof/work's assets
  ride the packaged binary's sidecar), `packages/core/src/application/bindings/command-core.mjs`
  (board init is built there with a lazy templates resolver, FF-16004), `packages/work-loop/src/dispatch.mjs`
  (its held-dispatch message names the resync verb), `packages/work/assets/boards/*/setup.mjs`,
  `setup.json` and `template.yaml` (listed by folder only). Read but not declared:
  `packages/foundation/src/fs.mjs` (writeJson), `scripts/workspace-boundaries.mjs`.
- 219/05 · ADR-006 amended at build: the definition's `board:` values are strings only, so the
  descriptions, types and colours live in the template's `setup.json`, not `board.descriptions`.
- 219/05 · review close, `fixed`: init selected the board before setup answered, so a failed
  sign-in (no terminal) left the project switched to a board it could not reach. It now selects
  only after setup succeeds, and E10's case asserts the config is untouched.
- 219/05 · review close, handed back as a story shape (`story (operator)`): `aof work publish-board
  <ref> --refinement-complete` (209/02, the refine-close publication) still sits outside the board
  group. Folding it in needs a name beside `board publish` and its own criteria.
- Pre-existing flake, not this story's: `219/00 task01 · The read before the write happens inside
  the journal's write claim` failed once with "Unexpected end of JSON input" in a 7-suite run, then
  passed 185/185 twice alone. The fixture board writes its state file non-atomically while the case
  reads it.
- 219/05 · found by the live run: the setup read nested three lists with descriptions under
  `teams(filter:)` and Linear refused it as "Query too complex" (HTTP 400). The recorded workspace
  has no complexity limit, so no recorded case could have caught it, which is 219/01's "the GraphQL
  documents are tested against the recording only" again. Split into three reads, verified live.
  The transport's 400 message now carries Linear's reason.
- 219/05 · found by the live run, handed back as a story shape (`story (operator)`): init keeps
  every file a project already has, so a fixed template module never reaches a project that
  installed an older one. The failed live run left the broken `setup.mjs` in software-factory, and
  it was removed by hand. Refreshing AOF's own template modules while keeping `board.yaml` needs a
  rule for a team that has edited its adapter.

- 219/06 · declared read set incomplete: `packages/work/src/identity.mjs` (`RECORD_DOC_BY_TYPE`),
  `packages/execution/src/run-transitions.mjs` (whether checkout reactors drain before run-start
  returns, which E10 needs; they do) and `wiki/work/TESTING.md`.
- 219/06 · declared write set incomplete: `test/golden/fixtures/work-stream/file-adapter.mjs` and
  `test/work/board-init.test.mjs` (each wraps the Linear template, which now must export
  `readDocuments` and `writeDocuments`), `test/arch/grade/acd-harness-ruling-ledgered.test.mjs` and
  `test/grade/harness-ruling-seam.test.mjs` (each pins every event's reactor list), and
  `packages/work/src/store/board-conflicts.mjs` and `work-item-store.mjs` (the document latch, and
  `syncDocuments` and `boardDocuments` on the store).
- 219/06 · pre-existing reds, fixed in this build because it moves the same rows: the
  `test/work/` budget measured 51 against a ceiling of 50 at HEAD (now 52, with 219/06's suite and
  the reason), and `scripts/workspace-runtime-audit.json` held a stale stamp for
  `packages/work/src/audit/census.mjs` since efd9e5e6 (same spawn digest; restamped with the reason).
  Both were confirmed red on a clean `git archive HEAD` copy before any change was made to them.
- 219/06 · `.aof/board-state/` is covered by no shipped ignore rule. The bases now hold each
  document's text there, so a project that commits `.aof/` would commit a second copy of what
  Linear holds, which is what stories 08 and 09 exist to prevent.
- 219/06 · reindex and renumber do not rename a moved story's task sub-issues. The next push does,
  because it publishes each story's tasks under the story's current ref.
- 219/06 review close (solo: structural, behavioural, craft; one round, no Blocker):
  - `fixed`: a `board pull` or `push` while a document stop stood answered "nothing to push" at
    exit 0. Both now list the standing stop (`stopped`) and exit 1. E18 asserts it.
  - `fixed`: an unused accumulator in the document resync.
  - recorded: ADR-007 says the `aof` block carries the frontmatter Linear has no field for; the
    build carries all of it (see build decisions). A superset, chosen for E6's byte-identical pull.
    Whether ADR-007's wording should say so is the architect's call at verify.
  - recorded: E8's `.aof-board-key` row. The key IS the Linear ID (ADR-003), so every request
    names it as the item's ID; the case asserts no request names the file and no document payload
    carries its content.
  - `story (operator)`: `.aof/board-state/` needs an ignore rule (see above), so the bases never
    become a committed second copy. It needs its own criteria, beside 08 and 09.
  - E1's replay clause is evidenced by the golden lanes run on their own (azure, alternate and
    linear, 0 failures, tree 3019069), not inside the E1 case.

## Verification

- [x] `@executable` suite green
- [x] Fitness functions green
- [ ] `@manual` signed off
