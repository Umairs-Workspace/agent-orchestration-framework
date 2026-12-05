---
doc: research
---
# 219 · Linear work store — Research

**Gathered:** 2026-12-04
**Method:** Linear's public GraphQL schema (`linear/linear` `packages/sdk/src/schema.graphql`, last
changed 2026-12-02) and Linear's developer docs on rate limiting and OAuth 2.0, read the same day.
No Linear workspace was available, so nothing here was measured against a live board.
**Status:** Desk research complete. The items under "Evidence still owed" need a live workspace.

## Writes carry no precondition

- **Finding:** `issueUpdate(id, input)` and `projectUpdate(id, input)` take only an ID and the
  partial input. No input field, argument or header lets a write fail on a stale value. Mutation
  payloads return `lastSyncId`, a workspace-wide sync position, but no entity exposes it to read.
- **Constraint:** Linear cannot refuse a stale write. AOF has to compare before it writes and
  verify afterwards (the SPEC's fallback). An edit that lands between the read and the write is
  overwritten. Only a later look at who made the change can show it.
- **Source:** schema `issueUpdate` (l. 21827), `IssueUpdateInput`.

## A create can carry its own ID

- **Finding:** `IssueCreateInput.id`, `ProjectCreateInput.id` and `ProjectRelationCreateInput.id`
  each accept "the identifier in UUID v4 format". The backend generates one only when it is
  omitted. AOF's board key (`.aof-board-key`, written by `randomUUID()`) is a UUID v4.
- **Constraint:** the board key can be the Linear ID. A create whose response is lost is found
  again by reading that ID, and a retried create cannot make a second item.
- **Source:** schema `IssueCreateInput`, `ProjectCreateInput`, `ProjectRelationCreateInput`.

## No custom fields; what each entity carries

- **Finding:** issues have no custom fields and no type. They have title, workflow state
  (`stateId`), `parentId`, `projectId`, `labelIds`, `sortOrder`, `subIssueSortOrder` and
  relations (`blocks`, `duplicate`, `related`, `similar`). Projects have name, `status` (workspace
  statuses of type `backlog`, `planned`, `started`, `paused`, `completed`, `canceled`),
  `labelIds`, `sortOrder`, `teamIds` and dependency relations (`ProjectRelation`, type
  `dependency`, anchored at start, end or a milestone). A project has no parent. No relation links
  an issue to a project except `issue.projectId`.
- **Constraint:** the ref, the item type and the backlog membership need a place on the board other
  than a custom field. A dependency between an issue and a project cannot be represented.
- **Source:** schema types `Issue`, `Project`, `ProjectRelation`, `IssueRelationType`.

## Change detection

- **Finding:** `updatedAt` is "when the resource was last meaningfully updated … Some background
  or housekeeping changes do not advance this timestamp." Issues and projects can be filtered on
  `updatedAt` and include archived and trashed rows on request. `IssueHistory` records the state,
  title, parent, project and relation changes (`relationChanges`) with `actorId` and `botActor`.
  It has no sort-order entry. `ProjectHistory` holds only an untyped `entries` object. `sortOrder`
  "may [be adjusted] to avoid collisions".
- **Constraint:** the adapter cannot assume that `updatedAt` advances for every tracked change,
  relations and order above all. Linear may move an item's sort order on its own, and if AOF
  compared the raw value, that would look like a teammate's edit.
- **Source:** schema `Issue.updatedAt`, `Issue.sortOrder`, `IssueHistory`, `IssueRelationHistoryPayload`, `ProjectHistory`.

## Rate limits

- **Finding:** an OAuth app gets 5,000 requests and 2,000,000 complexity points per hour per user
  or app user, refilled continuously (a leaky bucket). Business plans get twice that and
  Enterprise five times. A single query may not exceed 10,000 points. Each property costs 0.1, each
  object 1, and a connection multiplies its children by its page size, 50 by default. Linear asks
  integrations not to poll and recommends webhooks. Every response reports the remaining budget in
  `X-RateLimit-*` headers.
- **Constraint:** every node polling under the same app user draws from one budget. A full read of
  the stream with nested relation connections multiplies quickly and must be paged so that no page
  exceeds 10,000 points.
- **Source:** https://linear.app/developers/rate-limiting

## OAuth app grants

- **Finding:** since 1 April 2026 every authorization-code token is an access token that lasts 24
  hours, with a refresh token that lasts 30 days. Each refresh rotates the pair, and Linear says
  processes sharing an authorization must coordinate their refreshes. Updating an installation
  replaces its credentials. The client-credentials grant ("for server-to-server communication
  [that] cannot support a user-initiated OAuth flow") issues an app-actor token valid for 30 days
  with no refresh token. Several such tokens with the same scopes can coexist. Rotating the client
  secret revokes them. The grant must be switched on for the app, and the app user reaches every
  public team by default. Writes made with an app-actor token are attributed to the app.
- **Constraint:** with an authorization-code grant, every node sharing one authorization has to
  coordinate a rotating refresh token. Client credentials avoid that, but each node then holds the
  client secret. Either way, an expired, revoked or replaced grant has to be reported by name.
- **Source:** https://linear.app/developers/oauth-2-0-authentication

## Evidence still owed

These need a Linear workspace with a registered OAuth app. 219/01 records them in its
VERIFICATION before the adapter relies on them:

- **A1 — Which tracked changes advance `updatedAt`:** title, state, parent, project, label, sort
  order, and adding or removing a `blocks` relation or a project dependency. Testable in CI: no.
- **A2 — Whether Linear rebalances an integer `sortOrder`** that AOF wrote, and when. Testable in
  CI: no.
  **Measured 2026-12-05 (219/03 E9, VERIFICATION):** a create ignores the `sortOrder` it is sent
  and puts the new issue at the top of its status column; an `issueUpdate` keeps the value it is
  sent. So the adapter sets `sortOrder` with an update after each create. A sort-order change does
  not advance `updatedAt`.
- **A3 — The cost of a poll and of a full read** (`X-Complexity`) at 50 and 250 items, which
  bounds the poll interval for one node and for three. Testable in CI: no.
- **A4 — A client-credentials token minted on a second node does not revoke the first node's
  token**, and an expired or revoked one answers 401 with a reason that can be named. Testable in
  CI: no.
- **A5 — Whether `ProjectHistory.entries` names an actor**, so that a teammate's change to a
  project can be told apart from AOF's. Testable in CI: no.
