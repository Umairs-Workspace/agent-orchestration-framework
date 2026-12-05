# The Linear board template

Connect a project to Linear with one command, run in a terminal in the project:

```
aof work board init linear
```

It copies this template into the project's `.aof/boards/linear/` and selects it
(`work.store.manifest`). It asks for the OAuth app's client ID and secret (the secret is not shown
as you type), checks them with Linear, picks the team (asking only when the app reaches more than
one, or take `--set board.team=<key>`), and creates whatever statuses and labels below are missing,
each with a description. What already exists is kept. `--dry-run` shows all of this and writes
nothing. Running it again changes nothing. AOF's own code holds no Linear detail: it lives in this
template (219/ADR-003, ADR-006, FF-21901).

## How the stream maps onto one team

| AOF | Linear |
|---|---|
| A top-level item (milestone, chore, spike, UAT, prototype, standalone story) | A project in the team |
| A nested item (a milestone's story, a story's task) | An issue, in its project or under its parent issue |
| `depends` | A project dependency between projects, `blocks` between issues. An issue and a project cannot be related; the dry run lists such a dependency and publication leaves it off |
| Type | One label from the `"Work type"` label group |
| Status | A workflow state (issues) or a project status (projects) |
| Ref | The `<ref> · ` prefix of the issue title or project name |
| Correlation | The Linear ID itself: AOF's board key is sent as the ID on create |

Linear cannot refuse a stale write, so the definition declares `guard: compare`: AOF reads an item
before it writes it, and the next poll catches a teammate's edit its write overwrote.

## What the board needs

`init` creates these with the app's own access. Linear lets an app change only some workspace
settings, so anything it refuses is listed with where a Linear admin makes it in Linear; run `init`
again afterwards and it picks up from there. The adapter also checks them before its first write
and names anything missing.

- **Workflow states** in the team, for issues: `"Backlog"`, `"Todo"`, `"In Progress"`,
  `"Blocked"`, `"In Review"`, `"Done"`. Linear ships the others; `"Blocked"` and `"In Review"` are
  usually added.
- **Project statuses**, for projects: `"Backlog"`, `"Planned"`, `"In Progress"`, `"Blocked"`,
  `"In Review"`, `"Completed"`, `"Paused"`, `"Canceled"`.
- **A label group** named `"Work type"`, for both issues and projects, holding one label per type
  in product terms, which `mappings.types` maps back to AOF's: `"Work type/Epic"` (milestone),
  `"Work type/Story"`, `"Work type/Task"`, `"Work type/Chore"`, `"Work type/Research"` (spike),
  `"Work type/Acceptance"` (UAT) and `"Work type/Prototype"`. Rename them in `board.yaml` before
  running `init` to use your own.
- Descriptions for each come from `setup.json`, and fill only an empty description.

Created once by hand, in Linear → Settings → API → OAuth applications:

- **An OAuth app** for AOF, with the **client credentials** grant switched on, added to the team.
  Writes then appear in Linear as the app, which is how AOF tells its own edits from a teammate's.

## Signing in

Each control node signs in as the app with the client-credentials grant. Its credentials live in
`~/.aof/credentials/linear.json` in the home of the account that runs AOF, outside every
repository:

```json
{ "clientId": "…", "clientSecret": "…" }
```

On macOS and Linux the file must be readable by its owner only: `chmod 600 ~/.aof/credentials/linear.json`.
The adapter refuses a file others can read. No secret or token is ever written to the definition,
a recording or a message.

Only control nodes hold these credentials. The definition declares `access: control`, so the
control node never assigns this workspace's items to a mesh worker, a worker never polls the
board, and a worker's preflight names the board without probing it (219/04).

A missing or unreadable file is `linear-board-auth-missing`; a grant Linear refuses (switched off,
or a rotated or revoked secret) is `linear-board-auth-refused`; a team the app cannot reach is
`linear-board-access`. `aof work board-access` reports each, the first two at the sign-in stage.

## What is still to be measured

RESEARCH lists five behaviours a live workspace must confirm (A1–A5): which tracked changes
advance `updatedAt`, whether Linear rebalances `sortOrder`, the cost of a poll, whether two nodes'
tokens coexist, and whether project history names an actor. Until they are recorded in 219/01's
VERIFICATION the adapter takes the safe reading of each: every tracked relation advances the
revision, rank is relative order, the poll interval is 30 s, and a project change is never marked
as a teammate's.
