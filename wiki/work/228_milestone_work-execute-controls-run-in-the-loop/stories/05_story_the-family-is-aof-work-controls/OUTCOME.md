# 228/05 · The control family is aof work controls — Outcome

## Delivered

### The `aof work controls` family
The control family is `aof work controls show|map|check|document|record`, listed in `aof work`'s help and answering `--help`. `aof work loops …` and `aof work loop-record` get the CLI's ordinary unknown-command answer, with no alias.

### One check verb
`aof work controls check` loads the registry once and returns validation and groundedness together, exiting 1 on a validation error only; doctor, the L3 gate and the trigger read their own half of it.

### The registry lives in `.aof/controls/`
The bundle ships `controls/`, the derived document is `wiki/work/controls.md`, and `aof work update` moves an installed `.aof/loops/` registry to `.aof/controls/`, removes the empty folder, and retracts the old `.aof/loops/**` permission rules.

### A stranded registry is loud
A workspace on this aof that still holds records under `.aof/loops/` and none under `.aof/controls/` gets the error `registry-unmoved`, naming `aof work update`, never an empty registry that passes.

## Gaps

### A delivered register citation through the rename
- **Status:** open
- **Discharge condition:** a test reads a fitness register whose enforced-by cell cites `.aof/loops/…`, in a repository that committed the rename, and doctor resolves it.
ADR-006 §3's "a delivered citation still resolves" is untested: no delivered register cites `.aof/loops/` in an enforced-by cell, so E16 passes whether or not the old path resolves.
