# 05 · An operator connects a project to its board with one command — Outcome

## Delivered

### Board templates ship with AOF and are chosen by name
`@aof/work` ships `linear` and `azure-devops` templates under `assets/boards/`. `aof work board init` with no name lists them, an unknown name is refused, and a path installs a team's own template.

### Init installs, signs in, picks the team and prepares the board
`aof work board init <template>` copies the template into the project's `.aof/boards/`, signs this node in through the template's `setup` capability (asking for missing credentials only at a terminal), picks the team, adopts the statuses and labels that exist and creates the rest. It selects the board in `.aof/aof.config.json` only after setup succeeds. A repeat run changes nothing, and `--dry-run` writes nothing anywhere.

### Init names what only an administrator can do
Setup makes every change with the app's own `read,write` token. What Linear refuses it (a status description, a team-owned label) is listed with where a Linear admin makes it, and a label that clashes with an existing name is named before anything is written.

### The board verbs live under one group
`aof work board init | publish | access | resync` are the board verbs. `publish-stream`, `board-access` and `resync-board` still run and name their replacement.

### Linear's work types are product terms
The Linear template's type labels are the "Work type" group (Epic, Story, Task, Chore, Research, Acceptance, Prototype), mapped back to AOF's types by the definition. FF-21903 fails a shipped template that does not load with the shared loader.

### software-factory is connected to VoiceVox
software-factory selects the Linear board on workspace `voicevox`, team `VOI`, through the "AOF" app, and `aof work board access` passes there.

## Assumptions

- **Template files are installed once** — init keeps every file a project already has, so a project that installed an older template keeps its older adapter, setup and transport.

## Gaps

### Refreshing an installed template's code
- **Status:** open
- **Discharge condition:** init (or another verb) replaces a template's adapter, setup and transport modules with the shipped ones while keeping the project's edited `board.yaml`, under criteria for a team that edited its adapter.
An installed copy never receives the template's later fixes. software-factory's copy predates 219/06, which blocks 219/07 task03 and 219/09.

### The refine-close publication outside the board group
- **Status:** open
- **Discharge condition:** `aof work publish-board <ref> --refinement-complete` gains a name in the `aof work board` group, with its own criteria.
209/02's refine-close publication still runs under its old top-level name.
