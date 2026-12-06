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

## A product across repos

Linear has no notion of a repo, so the template carries it (219/ADR-008). Several repos can keep
their work on one team without it mixing:

- **`board.repo`** names this repo. `init` sets it to the project folder's name unless
  `--set board.repo=<name>` names another. Every project and issue AOF writes, sub-issues included,
  carries the label `"Repo/<repo>"`, and every read and poll asks only for items with that label.
  Two repos' refs, which both start at 00, therefore never meet. An item someone takes the label off
  reads as a missing linked item, and AOF stops on it.
- **`board.initiative`**, when set, names the product. Every project AOF writes is added to that
  initiative, so one view in Linear shows the product's whole roadmap across its repos. Set it with
  `--set board.initiative=<name>`; `init` creates the initiative when it is missing.

AOF sets only the labels and the initiative it owns. A teammate's own labels, another initiative a
project belongs to, a dependency on another repo's item and a project's own milestones are all left
as they are. A dependency between two repos is not read as an AOF `depends`.

## Where the documents live

The definition declares `documents: board`, so Linear is where the work is defined (219/ADR-007).
`documents.mjs` places what AOF hands it:

| Document | Linear |
|---|---|
| A top-level item's record (`SPEC.md`, `CHORE.md`, …) | The project's overview |
| `STORY.md`, then `EXAMPLES.md` under `## Example map` | The story issue's description |
| A task's `.feature` | Its own sub-issue, titled `<story ref>/<NN> · <Feature line>`, its scenarios in one `gherkin` block. It is Done once the story's `## Tasks` ticks it |
| Any other Markdown document of the item | A Linear document on the project or issue, titled by its file name |
| `diagrams/<stem>.svg`, embedded by a document | An uploaded file, linked from the document |

Frontmatter travels in a fenced block titled `aof` at the end of the description or document, so
the file comes back byte for byte. Mocks, diagram sources, run records, observability, the feedback
log and the board key stay in `wiki/work`.

A run pulls the board's changes when it starts and pushes its own when it ends, for its item, its
ancestors and its descendants; `aof work board pull [<ref>] [--check]` and `aof work board push
[<ref>]` do the same by hand. Edits to different lines are merged (`STATE.md` keeps both sides'
lines). When a teammate and AOF change the same lines, that document is written to neither side:
the item stops, the board's text is kept beside the file as `<file>.board`, and `aof work board
resync <ref>` pushes the text you settle on and clears the stop.

Still to be measured on a live workspace (219/06 task 04): whether Linear shows an uploaded SVG
inline, how large a description or document it accepts, and whether it returns a description's
Markdown exactly as written.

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
- **A workspace label group** named `"Repo"`, for both issues and projects, holding the label
  `board.repo` names.
- **The initiative** `board.initiative` names, when it is set. Initiatives must be switched on in
  the workspace (Linear → Settings → Initiatives).
- Descriptions for each come from `setup.json`, and fill only an empty description.

Created once by hand, in Linear → Settings → API → OAuth applications:

- **An OAuth app** for AOF, with the **client credentials** grant switched on, added to the team.
  Writes then appear in Linear as the app, which is how AOF tells its own edits from a teammate's.

## Signing in

Each control node signs in as the app with the client-credentials grant, asking for the scopes
`read`, `write`, `initiative:read` and `initiative:write`. Its credentials live in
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
