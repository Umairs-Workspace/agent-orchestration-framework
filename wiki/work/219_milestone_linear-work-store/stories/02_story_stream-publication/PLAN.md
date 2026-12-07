# 219/02 · Stream publication

## Mechanism

`aof work publish-stream [--dry-run] [--json]` follows `publish-board`'s shape. The command module
resolves the store, answers a skip in local file mode, and calls one store operation. The planning
lives in a new `board-migration.mjs` beside the journal. It takes one file snapshot, picks every
live stream row and every backlog row (never an archived one), and orders them topologically:
parents first, then dependencies, with stream order breaking ties and the backlog last. A cycle is
refused by name.

Each planned row says create, link or verify, from the journal entry and one `readItems({ keys })`
over the rows that hold a board key and no ID. Then come the shared checks: the type and status
are mapped, and each dependency resolves to a ref in the planned set. A dependency outside the set
is left off and listed (EXAMPLES Q1). Finally, when the definition has `dryRun`, it is called once
with the planned changes, and a relation it refuses is also left off. An unmapped type or status
refuses the whole run before the first write (Q2). The dry run returns this plan and stops.

The real run takes the journal's write claim once and, for each row in order, does what
`publishRefined` does: the board key, intent saved, then `reconcileBoardItem(..., { verifyExisting:
true })`. It stops at the first row that is not verified (Q3). To leave a dependency off, the row's
desired values come from `desiredBoardValues(item, local, links, { dependencies: "omit" })`, the
same option placement uses. Record the omission on the link entry, so that a later status change or
resync reproduces the same `dependsIds` and does not refuse with `work-board-dependency-unpublished`.

Promote reaches the store as `operation: "promote"`, which today falls through placement to files.
In board mode, wrap it as reindex and renumber are wrapped: refuse on a stop, then let the file
mutation run (its `--at` reindex already reconciles the shifted items through placement), and then
reconcile the promoted item itself under its new ref, membership and rank.

The verb moves the censuses 209 R1 lists. Every one is in `files:`, and 04_verb-registration names
them. Register the FF-21902 arch test in `test/arch/work/index.mjs`, and record its red probe.

## Verification step

In `work-item-store.suite.mjs`, publish a project-owned fixture board (as 209/02's suite does) with
the E1 stream: a dry run, then an interruption injected after 17/00's create, then a resume and a
repeat, checking the fixture's item count each time. Promote dark-mode to the tail and with
`--at 17`. Then run the census tests and the FF-21902 control. 219/03 proves the verb over the
recorded Azure and Linear boards.

## Out of scope

The recorded Azure and Linear replays (219/03). Archived items and board-to-board moves (SPEC).
