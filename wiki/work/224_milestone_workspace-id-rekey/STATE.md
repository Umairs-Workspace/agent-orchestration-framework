---
doc: state
---
# 224 · A duplicate workspace id can be moved onto the canonical one — State

## Progress

- Framed 2026-10-30 at 175's verify, as TECH_DEBT item 4's part E.
- Refined 2026-12-07 (`aof:refine 224 --all`, solo). ADR-001 to ADR-007, three fitness functions,
  and four stories, every one with its contract authored. The operator answered 224/01 Q1 (the
  newer row wins, and a tie goes to the canonical id) and Q2 (event ids and run records stay as
  history). ADR-003 and ADR-007 are accepted on those answers.
- 2026-12-08: 224/00 built and reviewed (`aof:continue 224`, solo). The register is
  `packages/mesh/src/workspace-keyed-places.mjs`; FF-22401 and FF-22402 are green, and FF-22401's
  red probe (a scratch `CREATE TABLE IF NOT EXISTS t (workspace_id TEXT)` appended to
  `packages/mesh/src/resync.mjs`) failed naming `packages/mesh/src/resync.mjs: t`, and the file was
  restored.
- 2026-12-08: 224/01 built and reviewed (solo). `packages/mesh/src/rekey-sqlite-participants.mjs`
  holds both participants; 29 projection cases and 8 journal cases are green.
- 2026-12-08: 224/02 built and reviewed (solo). `packages/mesh/src/rekey-file-participants.mjs`
  composes the descriptor, loop-record and identity participants; 16 scenario cases and the
  record homes' unit test are green.
- 2026-12-08: 224/03 built and reviewed (solo). `aof mesh rekey` is `mesh:rekey`
  (`packages/mesh/src/commands/rekey.mjs` over the engine `packages/mesh/src/workspace-rekey.mjs`,
  wired in `bindings/commands/mesh/rekey.mjs`); 13 verb cases green through the real CLI.
  FF-22403 is green. Red probes on real code: FF-22401 (above); FF-22402, a scratch
  `const PROBE_KEYS = Object.freeze(["probeId", "workspaceId"])` in `resync.mjs`, failed naming
  it, and the file was restored; FF-22403's list detector, run over HEAD's prune, found its 8-table
  list. The runbook is in `.claude/rules/build-deploy-restart.md` ("Merging a duplicate workspace
  id"). Task 02 (`@manual`, a live rekey) is aof:verify's.
- 2026-12-08: `aof:verify 224` on this MacBook. The story suites are green (87 cases) and each FF
  was probed red. A pre-gate sweep (all of `test/arch` and the usage and count pins, 3,351
  cases) was red on six cases, all 224's own (VERIFICATION F-03 to F-08). Each was fixed and is
  green. 224/00, 01 and 02 are accepted. E10 first named the Windows control node and a worker.
  The operator corrected that: every item is verified on this node. E10 was rewritten to this
  node and run live on a real duplicate seeded in the live stores (VERIFICATION, 224/03). F-01 was
  fixed. The one regression gate follows.

## Notes & decisions in flight

- The 2026-10-30 map of what a rekey must touch was re-read on 2026-12-07, and it was short.
  ADR-001 adds the places it missed:
  - the `loop-stops`, `loop-resumes` and `loop-starts` records (the start request's FILE NAME
    carries the id);
  - the managed checkouts, `checkouts/<id>`;
  - the journal's collapse key, `ws:<id>`.
  It also records that `global_assignment_directives` has no workspace column: it is keyed by
  assignment id and follows its assignment.
- Default decisions taken in this refine (technical, each recorded in an ADR):
  - an active assignment, or a pending recovery push or resync request, under the old id blocks
    the apply (ADR-004);
  - the apply holds the node's launcher lock, so it refuses while the desktop app runs. The
    preview takes no lock (ADR-005);
  - each node is rekeyed on its own, the workers before the control, and nothing is sent over
    the wire (ADR-005);
  - a checkout held under both ids blocks the apply, and no checkout is ever deleted (ADR-006);
  - a path-derived workspace gains a pin (ADR-006);
  - an unknown `--to` is shown in the preview rather than refused (ADR-002);
  - the move's record is kept at `<meshRoot>/rekeys/<from>--<to>.json` (ADR-002);
  - `prune-projection.mjs` reads the register and stays the delete tool (224/00).
- The collision rule lives in the register (`collisionWinner`), so 01 and 02 do not import each
  other. They share only `packages/mesh/package.json`, so the wave may run them one after the
  other.
- 224/00 build (2026-12-08). The census found two places ADR-001's context did not list, and both
  are registered with the disposition its own definitions give:
  - `<messaging>/discord-asks/<messageId>.json` (`ASK_MESSAGE_KEYS`, `ask-messages.mjs`) is
    `move`: a Discord reply is routed by the record's `(workspaceId, ref)`, so it must follow the
    asks it points at. It lives under the messaging store, not the mesh root. **224/02 must claim
    it**, or FF-22403 (every `move` place claimed by exactly one participant) will be red.
  - `<meshRoot>/cost/<node>.<daemon>.json` (`COST_LABELS`, `cost-meter.mjs`) is `transient`: the
    daemon rewrites it every 15 s.
  `presence/` is registered through `LOOP_ENTRY_KEYS` (its `loops[]` entries), and `sessions/`
  through the file name `session.mjs` builds.
- 224/00 build: the committed run records that ADR-007 keeps as history fit none of ADR-001's five
  kinds, so the register adds a sixth, `work-record`. An amendment to ADR-001's list, not to its
  rule.
- 224/00 build: `prune-projection.mjs` keeps its `--node` list (`global_nodes`,
  `global_node_workspaces`), because those rows are keyed by NODE id and the register is not about
  them. FF-22403 (224/03) should scope "no table list of its own" to workspace-keyed tables, or it
  will flag that list.
- 224/01 build (2026-12-08):
  - `global_resync_requests` carries the id a second time, in its key: `request_id` is
    `<workspaceId>::<itemRef>` (`resync.mjs` `resyncRequestId`), and `readResync` looks a request
    up by it. The register now names that carrier, and the participant rewrites the key with the
    column, so a moved request is found under `to`.
  - The register gains a fourth plan-entry kind, `history`, for what ADR-007 says the preview
    lists and leaves. It decides nothing in the apply.
  - A row that is a blocker is listed once, as the blocker, and not also as a move.
  - The participants are built from injected openers (`createRekeySqliteParticipants({
    openGlobalWorkProjectionStore, openEffectsJournal })`), because `@aof/mesh` does not depend on
    `@aof/effects`. 224/03 wires them from the core bindings; nothing calls them until then.
  - `BLOCKING_DISPATCH` names the three dispatch tables whose live states block the apply
    (ADR-004). That is a list of table names in the rekey, so FF-22403 (224/03) should scope its
    "no list of its own" to the places it moves, or this list will trip it.
- 224/02 build (2026-12-08):
  - **A red from 224/00, fixed here.** The register spelled the four loop-record directories
    (`loop-asks/` and its siblings) as place names, which broke the single-home controls FF-13001,
    FF-13101, FF-19105 and FF-13113 and two cases in `test/loop/loop-diag.test.mjs`. 224/00 never
    ran `test/arch/loop`. The register now names them `ask-requests`, `stop-requests`,
    `resume-requests` and `start-requests`, each with a `record` word (`ask`, `stop`, `resume`,
    `start`); each home reports that word, and the participant maps it through the register.
  - The descriptor path has one home, `workspaceDescriptorPath(workspacesRoot, id)`, exported
    by `global-node-registry.mjs`; the snapshot and the rekey both build it there.
  - The identity reads the project roots from the descriptors under BOTH ids, so it still finds
    the project after the descriptor participant has moved the descriptor; each root is checked
    with `resolveWorkspaceId` on a fresh load.
  - A project configured only by a root `aof.config.json` is a blocker
    (`rekey-config-not-pinnable`): the pin seam writes `.aof/aof.config.json`, which would shadow
    the root config. Found at the review close and fixed there.
  - The marker is rewritten through `writeRepoPublishedMarker` with its own `publishedAt` kept,
    and with a git-remote probe that answers nothing, because a rekey moves a marker and never
    publishes.
  - The Discord ask index (`discord-asks`, `move`) is still claimed by no participant: no
    224/02 scenario covers it, and `@aof/mesh` cannot import `@aof/messaging`.
- 224/03 build (2026-12-08):
  - **The Discord ask index is now claimed.** `ask-messages.mjs` gained `rekeyWorkspaceRecords`,
    composed into the files store before the identity, so FF-22403's "every `move` place claimed
    once" holds. No authored scenario covers it; the 224/02 file participants' scenarios run with
    it composed in. The register names it `discord-ask-index` (record `discord-ask`), so the
    `"discord-asks"` literal stays in its home alone.
  - The three dispatch tables that block an apply are marked `blocking` in the register
    (`assignment`, `recovery-push`, `resync`), and the participant maps each word to its owning
    module's states, so the rekey spells no table list (FF-22403).
  - FF-22403 reads "a list" as an array literal holding two or more register table names, so the
    prune's `--node` delete (`["global_nodes", "global_node_workspaces"]`, keyed by node id) is not
    one.
  - "Nothing names `from`" means no move, collision or blocker is left. The history ADR-007 keeps
    (journal event ids, committed run records) still names it and is listed, not counted, so an
    apply's re-preview answers "Nothing names a1 on this node outside the history the rekey
    leaves".
  - The engine owns the store order (projection, journal, files with the identity last), takes the
    launcher lock under its default name only for `--apply`, releases it in a `finally`, and writes
    `<meshRoot>/rekeys/<from>--<to>.json` with the plan and each store's losers; a store that
    throws is recorded and named.
- `aof graph build .` ran at 20:20 UTC on 2026-12-07 with no egress, and the boundaries cite its
  impact answers (ARCHITECTURE.md, Story boundaries).

## Feedback (for retro)

- 224/00: the story's `reads:` set was incomplete. The build also needed ADR-006 (for the
  checkout and identity dispositions), `packages/messaging/src/ask-messages.mjs` and
  `packages/foundation/src/cost-meter.mjs` (found by the census), and
  `test/arch/testing/acd-source-directory-budget.test.mjs`. Its `files:` set also missed that
  budget file: four new files pushed four budgeted directories over their ceilings
  (`packages/mesh/src` 54 -> 55, `packages/mesh/test` 36 -> 37, `test/arch/store` 22 -> 24,
  `test/mesh/identity` 8 -> 9). Each row was raised with its stated reason.
- 224/01: the journal scenarios could not live in the declared `packages/mesh/test` suite, since
  the mesh package cannot import `@aof/effects`, so they are in `test/store/rekey-journal.test.mjs`
  (not in `files:`). `files:` also missed the budget file again (`packages/mesh/src` 55 -> 56,
  `packages/mesh/test` 37 -> 38, `test/store` 26 -> 27). The PLAN asked for every table seeded
  through real writers; six tables only a publish fills (`workspaces`, `projection_metadata`,
  `projection_errors`, `global_workspace_descriptors`, `global_node_workspaces`,
  `work_item_observations`) are seeded column by column, the rest through their writers, and
  every table is created by production code.
- 224/02: `files:` missed the two core loop bindings (they must return `rekeyWorkspaceRecords`),
  `global-node-registry.mjs` (the descriptor path's one home), the yarn-installation allow-list
  and the budget (`packages/mesh/src` 56 -> 57, `test/mesh/identity` 9 -> 10). The `reads:` set
  missed the loop single-home controls, whose absence let 224/00's red through unseen.
- 224/03: `files:` missed `assemble.mjs`, the ask-message home and its binding,
  `packages/core/test/application.test.mjs` and `test/command/application-assembly.test.mjs` (both
  pin the command count, 159 -> 160), the yarn-installation allow-list and the budget
  (`packages/mesh/src` 57 -> 58, `packages/mesh/src/commands` 22 -> 23,
  `bindings/commands/mesh` 17 -> 18, `test/arch/store` 24 -> 25, `test/mesh/identity` 10 -> 11).
- Recorded findings (224/03 review close, Nits): the preview opens the projection store and the
  journal, so on a node that has neither it creates two empty databases; and a coded refusal
  under `--json` exits 0 with `ok: false`, the recover-push shape, while the human face exits
  non-zero.
- Verify (2026-12-08): the sweep found six reds that no story lane had selected: the mesh
  package's native command pin, the mesh CLI bijection probe, FF-16004's module ceiling (the
  binding loaded the engine eagerly), FF-9603 on a `PLAN.md`, two silent catches, and an undeclared
  fact writer (m42-d5). The 224/03 review ran its own suites and FF-22403 but not `test/arch` as a
  whole. A story that adds a verb or a store writer runs the whole of `test/arch` before review
  closes: about 16 minutes, against a gate's hour.
- Process (whole milestone): every story's build crossed the source-directory budget and the
  `files:` sets declared none of it, and 224/00's review never ran `test/arch/loop`, so its red
  (the register spelling the loop-record directories) surfaced only in 224/02. A refine that adds
  files to budgeted directories should list the budget file in `files:`.

## Verification

- [x] `@executable` suite green
- [x] Fitness functions green (FF-22401, FF-22402, FF-22403), each with a red probe
- [x] `@manual` signed off: a real duplicate rekeyed on this node's live stores (224/03 task 02, E10)
