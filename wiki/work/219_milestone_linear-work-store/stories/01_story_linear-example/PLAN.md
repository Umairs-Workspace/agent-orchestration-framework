# 219/01 · Linear example

## Mechanism

Mirror the Azure example's split. `graphql.mjs` is the transport: one `send(document, variables)`
over `fetch` to Linear's GraphQL endpoint, the client-credentials grant, the in-memory token held
until `expires_in`, a single re-mint on a 401, and the three named failures. It owns the credentials
file. Read it from the executing user's home, check its mode on POSIX, and never put the secret or
a token into an error, as `http.mjs` already does for `az`. `adapter.mjs` is the mapping, and the
`createLinearAdapter(definition, transport)` factory lets the tests inject recorded replies, as
`createAzureAdapter` does.

The definition declares `guard: compare`, `access: control` (219/04), `poll.intervalMs: 30000`
until A3, and `capabilities.dryRun`. The adapter checks the team once, before its first write: its
workflow states, the project statuses, and the "AOF type" label group with one label per mapped
type. Any gap is refused with `linear-board-mapping` and the missing name.

The mapping follows ADR-003. A top-level item is a project and a nested item is an issue. The ref is
the `<ref> · ` title prefix. The board key is the Linear ID on create, so a lost reply is found by
reading that ID. The revision is the latest of `updatedAt` and the tracked relations' `createdAt`
or `archivedAt`, in epoch milliseconds. Rank comes from relative `sortOrder` among linked items,
never from its raw value. `dependsIds` become project dependencies or `blocks` relations, and a
mixed pair is refused with `linear-board-relation-unsupported`. `dryRun` runs the same mapping and
writes nothing.

The feed queries issues and projects filtered on `updatedAt > cursor - overlap`, archived and
trashed included, and pages each query under 10,000 complexity points. It drops anything already
reported at or before the cursor. It marks a change `foreign` from issue history when the actor is
not the app's own user. Whether projects can be marked depends on A5. Write the A1–A5 results into
VERIFICATION before the code paths that rely on them are final.

FF-21901 extends `acd-board-provider-boundary.test.mjs` with Linear's tokens. Record its red probe
in the milestone VERIFICATION.

## Verification step

`linear-adapter.test-support.mjs` builds a recorded workspace from `linear-recordings.json`: the
team, its states, statuses and labels, an OAuth token endpoint, and an in-memory set of issues and
projects with history. It drives every `@executable` scenario through `createLinearAdapter`, and
the board-access scenarios through the public verb, in `work-stream.test.mjs` beside the 209/01
Azure cases. Then grep the recordings and captured messages for the fixture secret and tokens.
The `@manual` evidence runs against the operator's workspace from this MacBook.

## Out of scope

Replaying the 205 captures over Linear, the loop, and the live publish, conflict and migration runs
(219/03). The `access` key's mesh behaviour (219/04). Creating a team's states, statuses or labels.
