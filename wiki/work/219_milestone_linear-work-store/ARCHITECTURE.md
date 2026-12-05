---
doc: architecture
---
# 219 · Linear as the second project-owned board

## ADR-001 · Generalise the version-1 board definition additively

Keep `version: 1`, and keep every key 209 requires. The Azure and alternate definitions must
validate unchanged. Add three optional keys:

- `guard`, which is either `provider` or `compare`. The default is `provider`: the board refuses
  a stale write itself, as Azure does with its revision test. `compare` declares that the board
  cannot refuse a stale write, and AOF then emulates the guard (ADR-002).
- `poll.intervalMs` is the observation interval the launcher arms. When it is absent the interval
  is the current 5,000 ms (`BOARD_POLL_INTERVAL_MS`).
- `capabilities.dryRun` names an adapter export. It accepts the same changes as `applyChanges` and
  returns, per change, whether the board can represent it, writing nothing. Shared code uses it
  only to preview (ADR-005).

Mapping values stay strings that the adapter interprets. They need not name provider fields. The
revision an adapter reports stays a number that only grows. Each adapter chooses how to derive it.
A deleted item's conflict message names "the board", not Azure's recycle bin.

**Amended at contract, 2026-12-04 (219/01 Q6).** A fourth optional key, `access`, is either `any`
(the default, 209's behaviour) or `control`. `control` declares that only control nodes hold the
board's credentials. The control node then never assigns that workspace's items to a worker, a
worker arms no poll for it, and a worker's preflight reports it as control-only rather than
probing it. Story 219/04 owns the key and those three doors. Routing a worker's board reads and
writes through the control node is left to a later item.

## ADR-002 · Emulate the guard in shared execution when the board declares `compare`

Under `compare`, `reconcileBoardItem` reads the item before every write to a linked ID. A
revision other than the acknowledged one is handled exactly like a provider refusal today. AOF
classifies the change, retries once if it touched no tracked field, and otherwise latches the
conflict. The write itself carries no expected revision, and the readback after it must match the
desired values before AOF acknowledges anything. Resync keeps its read, write and read sequence.
A create is still guarded by its correlation key.

An edit that lands between that read and the write is overwritten, and the board's values give no
sign of it. An adapter's `readChanges` may therefore mark an observation `foreign: true` when a
tracked field was changed by an identity other than the one AOF writes as. The poll latches a
foreign change newer than the acknowledged revision, even when the values now match AOF's intent.
The 209/ADR-003 latch, stop and resync semantics are otherwise unchanged. 219/03 measures the
window from the read to the write's acknowledgement against the live board and records it.

### Diagram

Show one ordinary write under `compare`: the read and compare, the unguarded write, and the
verifying readback. Show the overlap window in which a teammate's edit can land. Show the next poll
that sees the foreign actor and latches the conflict. Keep the journal's acknowledged revision
separate from the feed cursor.

## ADR-003 · Map AOF's stream onto one Linear team

The example definition names one workspace and one team. A second team would be a second
definition, because each workspace selects one. Linear has no custom fields (RESEARCH), so:

| AOF | Linear |
|---|---|
| Top-level item (milestone, chore, spike, UAT, prototype, standalone story) | Project in the team |
| Nested item (a milestone's story, a task) | Issue. Its parent is a project (`projectId`) or an issue (`parentId`) |
| `depends` | Project dependency between projects, `blocks` between issues. An issue and a project cannot be related, so that pair is refused by name and listed by the dry run |
| Type | A label from one exclusive "AOF type" group |
| Status | Mapped per type to a team workflow state (issues) or a project status (projects). Missing states, such as Blocked, are an administrator's setup, and the adapter validates them before any write, as Azure does |
| Backlog membership | The backlog-category state or status. Only `not-started` can be shown there |
| Ref | The name or title prefix `<ref> · `, removed on read |
| Correlation | The Linear ID itself: the board key is a UUID v4, which Linear accepts on create |
| Order | Rank to `sortOrder`. If Linear rebalances (A2), rank comes from relative position among linked items, so a rebalance is never a teammate's edit. A2, measured 2026-12-05: a create ignores `sortOrder`, so the adapter sets it by an update after each create; a lost create found with other values is adopted and written again (F-02) |

Top-level items are projects so that a driver's `depends` (219 on 209) is always a project
dependency, which Linear can represent. The revision is the latest of the entity's `updatedAt` and
its tracked relations' timestamps, in epoch milliseconds, so every tracked change advances it
whatever A1 shows. The feed reads issues and projects updated since the cursor, archived and
trashed rows included, with an overlap that is deduplicated. Issue history supplies `foreign`. The
definition's `poll.intervalMs` keeps every node polling under one app user within a quarter of the
hourly budget measured in A3. Until it is measured, the interval is 30 s.

The definition, module and GraphQL transport sit at `test/golden/fixtures/work-stream/linear/`,
beside `azure-devops/`. Requests are made in process with `fetch`.

## ADR-004 · Sign each node in with the OAuth app's client-credentials grant

**Amended at contract, 2026-12-04 (219/01 Q1, Q6).** The operator accepted the grant for control
nodes only. Mesh worker nodes never hold the app's secret, the Linear definition declares
`access: control` (ADR-001), and "each node" below means each control node.

Each node mints its own app-actor token from the app's client ID and secret. They are read from a
credentials file in the executing user's home directory, outside every repository, with owner-only
permissions. The example adapter names the path. It holds the token in memory until
`expires_in`, and re-mints once on a 401. The scopes are `read,write`. No secret or token ever
reaches the definition, a recording or a diagnostic. Failures are named:
`linear-board-auth-missing` (no credentials), `linear-board-auth-refused` (the grant is off, or the
secret was rotated or revoked) and `linear-board-access` (the team cannot be reached). The 209
`board-access` verb already reports an `-auth-` code as the sign-in stage, and the desktop
preflight already runs it in the daemon's environment.

Because AOF writes as the app, history can tell its writes apart, which ADR-002 relies on. The
authorization-code grant was rejected. Its 24-hour token and rotating 30-day refresh token belong
to one installation that every node would share, so nodes would have to coordinate refreshes, and
a lapse needs a browser. A personal API key was ruled out by the operator on 2026-12-04. The cost
of this choice is a long-lived secret on each node, and rotating it stops every node until each
receives the new one.

## ADR-005 · Publish an existing stream through the publication journal

`aof work publish-stream [--dry-run] [--json]` publishes the live stream and the backlog to the
board that `work.store.manifest` selects. It orders parents before children and dependencies
before dependents, then follows stream order, with the backlog last. Each item takes the 209/ADR-002
path: a board key, intent persisted before the write, and `reconcileBoardItem` with
`verifyExisting`. An interrupted run resumes from the journal. A repeated run finds each item by
its correlation key and verifies it rather than creating another. The verb contains no provider
code (FF-21901) and never calls an adapter write itself (FF-21902).

The dry run reads the board and writes nothing. For each item it lists the create, link or verify
it would perform, with its relations and order. Before anything is written it reports what cannot
be represented. Shared checks cover an unmapped type or status and a dependency on an item outside
the set, such as an archived one. The definition's `dryRun` covers provider limits, such as
Linear's issue-to-project dependency.

Backlog items become publishable, with backlog membership and no rank. Promoting a linked backlog
item updates the board as reindex and renumber do. The verb publishes unrefined items, which makes
it the one exception to publishing at the refinement close (209/02 Q1). The operator asked for it
on 2026-12-04. Items created afterwards still publish at the close. Archived items and
board-to-board moves stay out.

## ADR-006 · Ship board templates, and connect a project to one with `aof work board init`

Added at 219/05's contract, 2026-12-05, after the operator set software-factory up on Linear by
hand.

**Templates.** A board template is a folder shipped in `@aof/work` at `assets/boards/<name>/`,
read through the package asset class (`packageAssetClass("@aof/work")`, core `asset-base.mjs`),
the way every other shipped template is read. It holds a definition (`board.yaml`), the adapter
modules, a README and a `template.yaml` with the template's one-line description. AOF ships
`linear` and `azure-devops`. The Linear and Azure examples move here from
`test/golden/fixtures/work-stream/`, and the golden lanes load them from here, so one copy exists.
A path may stand in for a name, for a team's own template.

**The verb.** `aof work board init [<template>] [--dry-run] [--set <key>=<value>]… [--json]`:

1. With no name, it lists the templates and writes nothing.
2. It copies the template into the project's `.aof/boards/<name>/` and sets `work.store.manifest`.
   A copy already there is adopted, and an edited `board.yaml` is never overwritten. A project
   whose manifest names another board is refused: board-to-board moves stay out (SPEC).
3. It calls the adapter's optional `setup` capability (ADR-001's `capabilities`, beside
   `accessProbe` and `dryRun`), handing it an I/O port (`say`, `ask`, `askSecret`, `choose`), the
   `--set` values and the dry-run flag. The adapter signs this node in, chooses what it needs (a
   Linear team), and prepares the board. It answers the definition values it chose, and what it
   created, adopted and could not create. Shared code writes the returned values under `board:` in
   the project's copy without reading them.
4. It runs the access probe, and ends by naming `aof work board publish --dry-run`.

The verb holds no provider name, endpoint or credential path (FF-21901). Without a terminal it
never prompts: a missing answer fails naming the `--set` key or the step to run interactively. No
flag carries a secret.

**Linear's `setup`.** It writes `~/.aof/credentials/linear.json` (directory 0700, file 0600) from a
prompted client ID and a hidden client secret, and verifies them by minting a token. It lists the
teams the app reaches, and chooses alone when there is one. For preparation it uses the app's own token:
Linear refuses the admin scope to a client-credentials app ("Invalid scope: admin", amended at
219/05's live run). Linear's states, project
statuses and the type label group are created when missing, each with the type, colour and
description the template's `setup.json` gives (the definition's `board:` values are strings only,
so they cannot carry them; amended at 219/05's build). A description is filled where the existing item has none,
and text someone wrote is kept. Each change Linear refuses the app is listed by name and
place for a Linear admin, and the rest still go through. Every request `setup` makes carries the adapter's
request time limit, as the access probe does (209/04 R1, recall `fadf7a55-3909-416b-ab2e-77a939ba6869`).

**Product terms.** The Linear template's type labels are a "Work type" group (Epic, Story, Task,
Chore, Research, Acceptance, Prototype). `mappings.types` maps them back to AOF's types, so nothing
outside the template changes.

**One command group.** The board verbs move under `aof work board`: `init`, `publish` (219/02's
`publish-stream`, renamed before it was ever committed), `access` (from `board-access`) and
`resync` (from `resync-board`). The two shipped names stay as aliases that run the new verb and
name it on stderr. Messages, the loop's resync hint and the desktop preflight use the new names.
The group reuses the `board` word that 25/ADR-001 retired from the UI serve verb. That ADR's
control forbids a `board` branch in the work dispatcher, which a routed group does not add. The
usage-surface check in `test/surfaces/work-ui-verb-rename.test.mjs` is narrowed to the bare serve
form.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
|---|---|---|---|
| FF-21901 | Linear's endpoint, GraphQL documents, OAuth endpoints and credential paths stay in the Linear template (`packages/work/assets/boards/linear/`, ADR-006). Shared code, including `board publish` and `board init`, names none of them. | `test/arch/work/acd-board-provider-boundary.test.mjs`, extending the m209/FF-20901 control | ADR-003, ADR-004, ADR-005 |
| FF-21902 | Only the publication journal writes to a board: `applyChanges` is called from `board-publication.mjs` and `board-conflicts.mjs` alone. | `test/arch/work/acd-board-writes-through-the-journal.test.mjs`, registered in `test/arch/work/index.mjs` | ADR-002, ADR-005 |
| FF-21903 | Every shipped board template loads with the shared definition loader: its definition validates, every declared operation and capability names an adapter export, and the board-init verb names no template or provider. | `test/arch/work/acd-board-templates-load.test.mjs`, registered in `test/arch/work/index.mjs` | ADR-006 |

Each control records a red probe in VERIFICATION when it lands. For FF-21901, plant an
`api.linear.app` URL and an `issueUpdate` document in shared code. For FF-21902, plant an
`applyChanges` call in a command module.

## Story boundaries

The code graph built at 11:30:55 UTC on 4 December 2026 has 23,397 nodes and 51,591 edges, with
no extraction egress. `board-publication.mjs` and `board-conflicts.mjs` import each other, and
`board-store.mjs` and `board-placement.mjs` depend on both. The guard emulation (ADR-002) therefore
lands as one change in 00, together with the schema and the definition loader. Nothing imports
`board-definition.mjs` directly, because the store loads it lazily, so the schema keys are free to
change in 00.

The Linear example (01) touches no shared module. The graph puts `board-adapter.mjs` beside
`work-stream.test.mjs` alone. Migration (02) adds a command and a store module that use the
publication exports, and placement's promote path. 01 and 02 can therefore run in parallel after
00. Conformance (03) consumes both.

Story 04 was added at the contract, when the operator kept the Linear secret on control nodes
(219/01 Q6). It owns the `access` key and the three mesh doors that read it: the assignment gate in
`assignment.mjs`, the observation the launcher arms, and the desktop preflight's board row. It
follows 00, which writes the same schema and loader, and runs beside 02, whose write set it does not
share. 01 follows 04 because its definition declares the key.

The new verb moves the censuses that 209 R1 lists: the command inventory and its two arch
bijections, the command-core contract and assembly tests, the application test, the source
directory budget and the workspace runtime audit. 02 declares them.

The architecture recall (`6f425a69-201f-4e65-9f37-91410a7f1508`) surfaced 209/03 R2. ADR-002's
read before the write runs inside the write claim, as every 209 write already does, and the poll
still reads outside it. The product recall (`80f99615-f477-4d46-9647-62b5ee320b42`) placed 205's
conformance suite last.
