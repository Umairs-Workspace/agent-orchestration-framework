---
doc: architecture
---
# 224 · A duplicate workspace id can be moved onto the canonical one — Architecture Decisions

The two ids are named `from` (the duplicate) and `to` (the canonical id) throughout.

## ADR-001: One register names every place keyed by workspace id

**Status:** Accepted
**Date:** 2026-12-07

**Context.** The read on 2026-12-07 found more places than the SPEC lists. There are 13 tables
with a `workspace_id` column across `projection-store.mjs:157-322`, `assignment-directive.mjs:228`,
`recovery-push.mjs:83` and `resync.mjs:118`. The journal `events` table carries the id in
`payload` and in `collapse_key` (`ws:<id>`, `publisher.mjs:249`). Under the mesh root there are
the descriptor files (`workspaces/<id>.json`, `global-node-registry.mjs:164`) and the loop records
`loop-asks/`, `loop-stops/` and `loop-resumes/`, which carry a `workspaceId` field. There is also
`loop-starts/`, whose file NAME is `<workspaceId>--<scope>.json` (`stop-request.mjs:293`). The
managed checkouts are `checkouts/<id>` (`worker-repo-admission.mjs:260`). The config carries the
`mesh.workspaceId` pin and the `mesh.repo.workspaceId` marker. `scripts/prune-projection.mjs`
spells its own list of 8 tables, and that list is why it misses the other 5. A second list goes
stale in the same way.

**Decision.** `packages/mesh/src/workspace-keyed-places.mjs` is the one register. Each entry names
the place, its kind (`sqlite-table`, `journal`, `runtime-file`, `config-key` or `checkout-dir`),
the column, field or path that holds the id, and one disposition:
- `move`: the rekey rewrites it;
- `follows-assignment`: the place is keyed by assignment id and holds no workspace id, so it moves
  with its assignment and nothing is rewritten. `global_assignment_directives` is the one such place;
- `transient`: a liveness record with a TTL that a daemon rewrites (`sessions/`, `presence/`). The
  rekey runs with the daemons stopped (ADR-005), so these expire, and the restarted daemons write
  them under `to`;
- `history`: a mention that records where something happened and that nothing looks up by
  workspace id (ADR-007).

The register also holds the participant contract (ADR-002). The rekey and `prune-projection.mjs`
take their table lists from the register and spell no list of their own.

**Alternatives considered.**
- Derive the tables from `PRAGMA table_info` at run time. Rejected: it finds tables, but not files,
  config keys or JSON fields, and it cannot carry a disposition.
- Extend `TABLE_CLASSIFICATION` (`store-metadata.mjs`). Rejected: that registry classifies tables
  by authority (fact, projection or meta). Workspace keying crosses two databases and four kinds of
  file, so putting it there would give that registry a second job.

**Consequences.** A new workspace-keyed place fails the census (FF-22401, FF-22402) until it is
registered with a disposition. `prune-projection.mjs` now reaches every table in the register.

**Invariant.** Every place that holds a workspace id is in the register. The rekey and the prune
read the register (FF-22401, FF-22402, FF-22403).

## ADR-002: A rekey is a plan of participants, previewed by default and applied one store at a time

**Status:** Accepted
**Date:** 2026-12-07

**Context.** The SPEC requires a dry run by default and one transaction per store. The stores
cannot share one transaction: `projection.sqlite` and `journal.sqlite` are separate databases, and
files are renamed one at a time.

**Decision.** A participant owns one store. `plan({ from, to, paths })` reads and returns entries.
Each entry is a `move`, a `collision` (winner and loser, ADR-003) or a `blocker` (ADR-004 and
ADR-006). `apply(plan)` writes. Each SQLite participant applies inside one `BEGIN IMMEDIATE`. Each
file participant writes each file through the atomic temp-and-rename seam (`writeText`). The verb
always plans, and `--apply` re-plans and applies under the lock (ADR-005). Any `blocker` refuses
the whole apply before the first write. The participants apply in a fixed order: the data stores,
then the runtime files, then the identity (the pins and markers) last. A partial failure therefore
leaves the workspace still resolving `from`, and running the same command again completes the
move, because rows that already moved no longer match `from`. Each apply records the plan and its
outcome to `<meshRoot>/rekeys/<from>--<to>.json`.

**Alternatives considered.**
- One transaction across the stores with `ATTACH DATABASE`. Rejected: it does not cover the files,
  and it couples two databases with separate owners.
- A forward-only migration log. Rejected: re-planning from the stores' current state is already
  idempotent, so a log would be a second record to keep in step with them.

**Consequences.** The preview is the plan the apply would execute, so the operator reviews what
will actually be written. Running `aof mesh rekey --from X --to Y` after an apply lists nothing,
and that is the check that the move finished. The preview also says whether `to` is already known
on this node (a descriptor, a row or a pin). A typo in `--to` would otherwise move everything onto
an id nothing uses. A `to` that is new to the node is not refused, because a worker that has only
ever cloned under `from` legitimately has nothing under `to` yet.

## ADR-003: When a key is held under both ids, one row wins and the loser is kept in the report

**Status:** Accepted. The operator chose option (a) on 2026-12-07 (224/01 Q1).
**Date:** 2026-12-07

**Context.** Ten of the tables, and the descriptor files, are keyed by workspace id plus another
part. Examples are `work_items (workspace_id, ref)`, `global_item_branches (workspace_id,
item_ref)` and `work_item_observations (workspace_id, ref, node_id)`. A repo that published under
both ids holds the same key twice. The SPEC requires a stated winner, and it requires that the
loser is reported and never silently dropped.

**Decision.** The newer row wins, and the `to` row wins a tie or a missing time: option (a) below. The rule is applied the same way everywhere. The preview
lists each collision with both rows. The apply writes each losing row, whole, to the rekey record
(ADR-002) before it deletes the row. A descriptor file or loop record held under both ids follows
the same rule as the rows. There are two candidates for the winner:
- **(a) The newer row wins.** The time each store already records decides: `updated_at`,
  `observed_at`, `occurred_at`, `published_at` or `requestedAt`. When the times are equal, or one is
  missing, the `to` row wins. This keeps the branch cache correct: if `from` holds the newer branch
  for an item, the next dispatch builds on that branch rather than on an older one, which is the
  wrong-base dispatch the cache exists to prevent (`assignment-directive.mjs:207-225`). This is the
  architect's recommendation.
- **(b) The `to` row always wins.** Rows under `to` are what the pinned clone reports today. The
  rule is simpler to state, and it loses the newer `from` value whenever one exists.

**Alternatives considered.**
- Refuse the rekey on any collision. Rejected: every repo that published under both ids collides
  on every item row, so the verb would refuse in exactly the case it exists for.

## ADR-004: Dispatch history moves, and a live assignment under the old id blocks the apply

**Status:** Accepted
**Date:** 2026-12-07

**Context.** The SPEC requires a stated decision for assignments, branches, directives and
observations. m35/ADR-003 allows at most one active assignment per `(workspaceId, itemRef)`.
Moving an active `from` assignment onto a ref that has an active `to` assignment would break that
rule. A worker running that assignment would also report frames under `from` after the move.

**Decision.**
- **Assignments.** The settled assignments (`TERMINAL_ASSIGNMENT_STATES`) move. Any assignment
  under `from` in `ACTIVE_ASSIGNMENT_STATES` is a `blocker`, and the preview names each one. The
  operator withdraws it, or waits for it to settle, and then applies.
- **Directives** are `follows-assignment`: they are keyed by `assignment_id` and have no workspace
  column, so they come along with their assignment.
- **Recovery pushes and resync requests** move. A request that is still pending under `from` is a
  `blocker`, for the same reason as an active assignment.
- **The branch cache** (`global_item_branches`) moves. Collisions follow ADR-003.
- **Observations** move. Collisions follow ADR-003, and a lost observation costs one re-baseline
  (164/ADR-002).

**Consequences.** The fleet and the board read one workspace with its whole dispatch history.
m35/ADR-001's rule that an assignment record is never swept holds, because an assignment is moved
and never deleted.

## ADR-005: The apply holds this node's launcher lock, and the workers are rekeyed before the control

**Status:** Accepted
**Date:** 2026-12-07

**Context.** A running daemon holds its workspace's id in memory. Every presence tick, publish
pass and observation it writes re-creates rows under `from`. Each node has its own stores, so a
rekey is local to one node. A worker reports frames under whatever id its checkout pins, and the
control writes those frames into its own store.

**Decision.** `--apply` takes the node's launcher lock (`acquireMeshLauncherLock`,
`launcher-lock.mjs:90`) before its first write, and holds it to the end. While the desktop app's
daemons are running the lock is held, so the apply refuses with `rekey-daemon-running` and names
the pid. While the apply runs, no daemon can start. The preview takes no lock and runs at any time.
The verb runs on one node. Its output says to rekey the workers first and the control last: a
worker that still pins `from` after the control has moved re-creates `from` rows on the control.
Nothing travels over the wire.

**Alternatives considered.**
- Ask the running daemons to rekey through the stream. Rejected: it needs a new frame, and an
  in-memory id changed mid-tick. A restart is already the documented way to pick up a change.
- Push the control's rekey to every worker. Rejected as out of scope. The SPEC has the operator
  run it on each node.

**Consequences.** The procedure on each node is to quit the app, preview, apply, and relaunch with
`aof mesh desktop run`. That is the restart flow that `.claude/rules/build-deploy-restart.md`
already documents.

## ADR-006: The identity moves last, through the existing pin seam, and a checkout is never deleted

**Status:** Accepted
**Date:** 2026-12-07

**Context.** A workspace resolves `from` in one of two ways: its config pins `from`, or it has no
pin and `from` is its path derivation (`workspace-identity.mjs:42`). If the rekey moved every row
and left the identity alone, the next publish would re-create `from`. The SPEC rules out changing
`resolveWorkspaceId`.

**Decision.** The identity participant finds every workspace on this node that resolves to
`from`. Those are the project root named by the `from` descriptor and the managed checkout
`checkouts/<from>`. For each one it writes `mesh.workspaceId = to` into the workspace's
`.aof/aof.config.json`, through `pinWorkspaceIdInCheckout`'s atomic seam
(`worker-repo-admission.mjs:562`). A path-derived workspace gains its first pin in this step. It
rewrites `mesh.repo.workspaceId` when that marker names `from`, and renames `checkouts/<from>` to
`checkouts/<to>`. When `checkouts/<to>` already exists, the participant returns a `blocker` that
names both directories. A checkout can hold unpushed work, so the rekey never deletes one. The
operator removes one of the two and applies again. A pin written into a committed config shows
up as a diff for the operator to commit. `resolveWorkspaceId` is not changed.

**Consequences.** After the restart, every daemon on the node resolves `to`.
m34/ADR-010's published marker keeps its meaning: it now names `to`.

## ADR-007: What stays as history

**Status:** Accepted. The operator agreed on 2026-12-07 (224/01 Q2) that these three stay as history.
**Date:** 2026-12-07

**Context.** Some mentions of `from` are records of where something happened, and nothing reads
them by workspace id:
- the journal `event_id`s that embed the id (`workspace-changed:<id>:<digest>`,
  `publisher.mjs:245`), which `effect_steps` references by key;
- the run records committed under the work tree, whose bodies carry `workspaceId`, and git owns
  their history;
- the `work_item_runs.record_json` bodies, which mirror those committed records.

**Decision.** These three are `history` in the register, and the rekey leaves them
unchanged. Journal `payload` values and `collapse_key` are `move`: the reactors read a payload's
`workspaceId` to act, and a collapse key under `from` would stop superseding the steps owed under
`to`. The milestone's claim that nothing names the old id is then checked against every `move`,
`follows-assignment` and `transient` place in the register, and the preview lists the `history`
mentions it leaves.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
| --- | --- | --- | --- |
| FF-22401 | Every SQLite table that any `packages/*/src` module creates or alters with a `workspace_id` column is in the register with a disposition. An unregistered table must be detected. | `test/arch/store/acd-workspace-keyed-tables-census.test.mjs` — pending | ADR-001 |
| FF-22402 | Every runtime-root record whose key list carries `workspaceId`, and every path built from a workspace id, is in the register with a disposition. An unregistered segment must be detected. | `test/arch/store/acd-workspace-keyed-records-census.test.mjs` — pending | ADR-001 |
| FF-22403 | The rekey and `prune-projection.mjs` spell no list of table names of their own, and every `move` place in the register is claimed by exactly one rekey participant. A second list or an unclaimed place must be detected. | `test/arch/store/acd-rekey-reads-the-register.test.mjs` — pending | ADR-001, ADR-002 |

## Earlier decisions

Recalls on 2026-12-07: the architect's (`F93560FC-A8E8-402E-B6BD-86F0FD379D6F`) and the product
owner's (`589C8EE6-B3FD-4AF1-AF17-89C3A39F96D8`).
- m35/ADR-003 (one active assignment per item) is honoured by ADR-004.
- m35/ADR-001 (an assignment record is never swept) is honoured: assignments move and are never
  deleted.
- m34/ADR-010 (the published marker) is honoured by ADR-006.
- m34/ADR-003 (the store is a rebuildable projection) is departed from on purpose. The rows of the
  `projection` class move instead of being rebuilt. A rebuild needs the daemons, which are stopped
  during the apply, and it would lose `from` rows that no live workspace will report again.
- m38/ADR-003 (presence aggregates every workspace) does not bear on the move, because presence is
  `transient`.
- m175's open gap "Duplicate workspace ids" is discharged when this milestone is accepted.

## Story boundaries

The code graph rebuilt at 20:20 UTC on 2026-12-07 (23,914 nodes, 52,795 edges, no egress).
`graph impact` keeps the two stores apart:
- `projection-store.mjs` is imported only by the global-work-store binding and its tests;
- `journal.mjs` only by the effects binding;
- `ask-request.mjs` and `stop-request.mjs` only by their loop bindings;
- `worker-repo-admission.mjs` by the node-registry and repo-admission bindings.

No store module imports another, so one participant per store cuts no edge.
- **00** (stage 1) holds the register and its census, because 01, 02 and 03 all compose it.
- **01** (stage 2) covers the two SQLite stores.
- **02** (stage 2, parallel with 01) covers the runtime files and the identity.
- **03** (stage 3) is the verb. It composes both sets of participants, takes the lock, writes the
  rekey record, and carries the live check on the Windows control node and a worker.
