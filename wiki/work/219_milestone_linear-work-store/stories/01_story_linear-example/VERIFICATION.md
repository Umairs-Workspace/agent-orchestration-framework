---
doc: verification
---
# 219/01 · Linear example — Verification

## Live evidence (RESEARCH A1–A5)

Measured on workspace `voicevox`, team `VOI`, through the "AOF" app, on 2026-12-05 (219/03 E9) and
2026-12-06 (verify; A1 on throwaway items the probe created and then deleted). Every row is now measured. Each rule in `packages/work/assets/boards/linear/adapter.mjs` that rests on one cites it.

| id | question | status | the adapter's reading until measured |
|---|---|---|---|
| A1 | Which tracked changes advance `updatedAt`: title, state, parent, project, label, sort order, a `blocks` relation, a project dependency | Measured (2026-12-06, the operator's probe on throwaway VOI items, deleted after): an issue's title, state, parent, project and label each **advance** it. A `sortOrder` change does **not**. A `blocks` relation advances the **blocked** issue's `updatedAt` and not the blocking issue's. A project dependency does **not** advance the dependent project's. | The revision is the latest of `updatedAt` and every tracked relation's `createdAt` and `archivedAt`, so a relation that does not advance `updatedAt` still moves the revision. That holds for every read of the item, so the write guard sees a dependency a teammate added. The poll does not: it asks for projects with `updatedAt` after its cursor, so it never fetches a project whose only change is a dependency (F-11). An issue's `blocks` relation reaches the poll through the relations feed, keyed by the blocked issue, which is where AOF keeps `depends`. Rank is never part of the revision. |
| A2 | Whether Linear rebalances an integer `sortOrder` that AOF wrote, and when | Measured (2026-12-05): Linear ignores a create's `sortOrder` and puts the new issue at the top of its column (-41, -1072, …); an `issueUpdate` with `sortOrder` keeps the value. | The adapter creates an item without its ref, then one update names it and sets its `sortOrder` (milestone VERIFICATION, F-02). Rank is relative order among linked siblings. |
| A3 | The complexity cost of a poll and of a full read at 50 and 250 items | Measured (2026-12-06) at 13 items: Linear prices a page by its requested shape, not its results (an issues page costs 159 for 12 rows and for 0; a projects page 10,000 for 1). A poll is 4 requests and 10,305 points (viewer 1, issues 159, relations 145, projects 10,000). A full read is 14,782 (team 3,420, labels 602 + 601, issues 159, projects 10,000). A by-ID read of one issue is 20,477 (its siblings read every project). The app's budget is 2,000,000 points and 5,000 requests an hour. A poll reads only items updated since its cursor, so at 50 or 250 linked items it is still one page of each; a full read adds 159 per 50 issues and 10,000 per 50 projects. | `poll.intervalMs` is 75,000: 48 polls an hour cost 494,640 points, inside a quarter of the budget; 30 s would cost 1,236,600 (62%). The projects page sits at Linear's 10,000-point per-query limit (F-05). |
| A4 | A second node's client-credentials token does not revoke the first, and an expired or revoked token answers 401 with a reason that can be named | Measured (2026-12-06): a second token minted from the app's credentials answered, and the first still answered after it, as the same app actor. An invalid token answers HTTP 401 "Authentication required, not authenticated" (`AUTHENTICATION_ERROR`). No token value was printed or kept. The second mint was made from this node with the same credentials, not from a second machine. | Each node mints its own token. A 401 re-mints once, and a second 401 is `linear-board-auth-refused`. |
| A5 | Whether `ProjectHistory.entries` names an actor | Measured (2026-12-06): `ProjectHistory` has the fields `id, createdAt, updatedAt, archivedAt, entries, project` and no actor. `entries` is untyped JSON, and project 00 had no history entries after AOF's writes. | A project change is never marked `foreign` (EXAMPLES Q4). Top-level items rely on the read before each write. |

The GraphQL documents follow Linear's public schema as RESEARCH read it on 2026-12-04, and the
recorded workspace accepted shapes Linear refuses twice: the setup read was "Query too complex"
(219/05), and the change feed's `issueRelations(filter:)` does not exist (F-04, fixed 2026-12-06 and
measured live). The reads (full, by ID, poll) are now confirmed live; the writes were confirmed by
219/03 E9's migration.
