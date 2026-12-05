---
doc: verification
---
# 219/01 · Linear example — Verification

## Live evidence owed (RESEARCH A1–A5)

None of these has been measured: no Linear workspace or OAuth app is set up yet (STATE, 219/01
`@manual`). Until each is recorded, the adapter takes the safe reading named here. Each rule in
`test/golden/fixtures/work-stream/linear/adapter.mjs` that rests on one cites it.

| id | question | status | the adapter's reading until measured |
|---|---|---|---|
| A1 | Which tracked changes advance `updatedAt`: title, state, parent, project, label, sort order, a `blocks` relation, a project dependency | Owed | The revision is the latest of `updatedAt` and every tracked relation's `createdAt` and `archivedAt`, so a relation that does not advance `updatedAt` still moves it. The recorded workspace takes the worst case: a relation never advances either end's `updatedAt`. |
| A2 | Whether Linear rebalances an integer `sortOrder` that AOF wrote, and when | Owed | Rank is the item's AOF number reassigned by relative `sortOrder` among its linked siblings, never the raw value. A rebalance that keeps the order keeps every rank. |
| A3 | The complexity cost of a poll and of a full read at 50 and 250 items | Owed | `poll.intervalMs` stays 30,000 in `board.yaml`. Each query pages 50 nodes. |
| A4 | A second node's client-credentials token does not revoke the first, and an expired or revoked token answers 401 with a reason that can be named | Owed | Each node mints its own token. A 401 re-mints once, and a second 401 is `linear-board-auth-refused`. |
| A5 | Whether `ProjectHistory.entries` names an actor | Owed | A project change is never marked `foreign` (EXAMPLES Q4). Top-level items rely on the read before each write. |

The GraphQL documents in `adapter.mjs` (`DOCUMENTS`) follow Linear's public schema as RESEARCH read
it on 2026-12-04. They are tested against the recorded workspace only. The first live run (219/01
`@manual`, then 219/03) confirms them.
