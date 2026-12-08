# 225/05 · Validate says which commands a role key still reaches at version 2 — Outcome

## Delivered

### Narrowed-key warnings
At version 2, `aof project validate` warns for `work.agents.productOwner` and each role-keyed `work.agents.models` or `work.agents.effort` entry that version 2 narrowed, naming the key, the commands version 2 took from it and the commands it still reaches, all derived from the version 2 render, never from a hand list.

- **Quiet when unchanged** — a key version 2 did not narrow is not reported unless it reaches nothing, a version 1 project gets no such warning, and under solo a role entry keeps only the existing "ignored under solo" notice.
- **Never an error** — a narrowed key leaves the config valid.

### Warnings printed by name
`aof project validate`'s text output prints each warning of a valid config as `warning: <path> <message>` under the count.

## Assumptions

### Narrowed-key warnings
- **The project's runtimes are `runtimes` in the config, else Claude Code** — a project that records its runtimes only in the lock is judged on Claude Code's render.
