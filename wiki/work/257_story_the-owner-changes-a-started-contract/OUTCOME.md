# 257 · The owner can change what a started story is measured against, and an agent cannot — Outcome

## Delivered

### Re-scoping a started story
`aof work rescope <ref> --to <where> --reason "<why>"` takes tasks the owner moved out of a started story out of its pinned contract, and later moves pass with no `--base`.

### An owner's approval at a terminal
The pinned contract changes only when the story's ref is typed at a terminal, by `rescope` or by a move with `--base`; an agent's session, a loop's session and a shell with no terminal are refused.

### A contract that follows a renumber
A renumbered story, and a story in a project that is a folder inside its repository, is measured against its own pinned tasks.

## Assumptions

- **The agent follows its tools** — it runs as the same user, so one that sets out to forge the approval could fake a terminal or move the git ref.
- **The agent's shell names itself** — a session is recognised by the keys its runtime sets.

## Gaps

### `--base` where nothing is pinned
- **Status:** open
- **Discharge condition:** no story is in progress whose build started before contracts were pinned, or `--base` asks the owner there too.
