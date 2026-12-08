# 225/02 · The cost report counts a build helper's code as build — Outcome

## Delivered

### Tier table
`aof work observe` splits agent output by one declared table, `AGENT_TIERS` (`packages/work/src/observe.mjs`): `aof-developer`, `aof-helper-light` and `aof-helper-standard` are build, `aof-judge` and the governance roles are governance, and any agent type the table does not name is unattributed, never governance.

- **Percentages** — build and governance percentages are taken over build plus governance only, and unattributed and inline output are shown beside them as shares of all output.

### Inline output
A session's own main-thread output, inside the start and end of each run the item records, is reported as inline, unsplit, and never added to build or governance; a run whose record names no session is reported as not measured, never as 0.

- **Counted once per session** — a milestone whose stories' runs share one session counts each message of it once.

### One count per message
The report counts each transcript message once, by its `message.id`, however many rows repeat its `usage`; a row with usage and no id is its own message.

- **Run records read as stamped** — the per-phase table shows each run's recorded spend as it is; correcting that spend is 225/06's.

## Assumptions

### One count per message
- **Rows sharing a `message.id` carry identical usage** — measured over 60 transcripts on 2026-12-08; a vendor change that splits usage across rows would undercount.
