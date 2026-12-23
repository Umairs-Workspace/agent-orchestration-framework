# 248 · The loop builds a standalone item, and never says done while an item in its scope is not — Outcome

## Delivered

### Standalone items in the loop
`aof work start <ref>` builds and verifies a standalone story, chore or spike in the main checkout, under either concurrency setting and inside a range with milestones.

### Standalone stories in next
`aof work next <ref>` offers a standalone story when the scope names it by number, alone or in a range.

### A done that means done
The loop halts on `scope-unfinished`, naming each item and its status, when nothing is left to offer and an item in its scope is not done.

## Assumptions

- **The main checkout is trusted** — Claude Code asks before it works in a new folder, so an unattended run on a fresh clone needs `aof work auto-approve --trust` first.

## Gaps

### Standalone stories in an unscoped next
- **Status:** open
- **Discharge condition:** `aof work next` with no scope offers standalone stories, or the operator decides it should not.

### A halted run still exits 0
- **Status:** open
- **Discharge condition:** a caller can tell a halted `aof work start` from a finished one without reading the item's status.
