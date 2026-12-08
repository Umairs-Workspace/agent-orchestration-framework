# 225/04 · The prompt audit catches a helper told to run what it cannot — Outcome

## Delivered

### Helpers in the role map
The prompt audit's role-tool rule knows the judge, the light helper and the standard helper, so a clause that orders one of them to run a program its installed grant lacks is reported.

### OpenCode grants read from `permission:`
The audit reads an agent document that has no `tools:` key from its `permission:` block: the agent's own `bash` entry decides, else its `"*"` entry, else the tool is not granted, and a tool whose entry is a pattern map counts as granted.

- **False warnings gone** — the version 1 render's six warnings on the OpenCode architect and the version 2 render's three on the build helpers' OpenCode documents no longer appear.

### Helpers routed by the resolved mode
At version 2 the helpers are always routed as agents, and the role agents by `agentModeFromConfig`, so an unset or unknown mode at version 2 is orchestrated.

## Assumptions

### OpenCode grants read from `permission:`
- **Only the OpenCode rendering writes a `permission:` block without `tools:`** — a Codex agent document is `.toml`, which the audit's corpus does not read.

## Gaps

### A forbidding clause read as an order
- **Status:** open
- **Discharge condition:** rule one tells a clause that forbids a run ("never run …") from one that orders it.
A clause that forbids a run is read as an order; it reports nothing in the shipped text, because both build helpers are granted Bash.
