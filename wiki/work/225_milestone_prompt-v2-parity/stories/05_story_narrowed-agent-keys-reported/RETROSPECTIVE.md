---
doc: retrospective
promotionFrom: 3
---
# 225/05 · Validate says which commands a role key still reaches at version 2 — retrospective

## R1 · A `@manual` scenario read output the command did not print

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** qa · **Raised by:** developer (`aof:continue 225/05`) · **Promoted to:** none

**What happened:** The `@manual` scenario asks that each warning name its key and the commands it
still reaches. `aof project validate`'s text output printed only a warning count for a valid
config, so the scenario could not pass whatever the warning said. The build changed
`validate-shared.mjs` to print each warning, which re-stamped two audited child-process calls in
`scripts/workspace-runtime-audit.json`. Neither file was declared.

**Lesson:** At Contract, run the command a `@manual` scenario reads and check it prints the thing
the scenario reads. A message that exists only in the JSON is not on the operator's screen.

**Refs:** STATE.md `## Feedback (for retro)` (2026-12-08, "the declared read and write sets were
incomplete, by three files").
