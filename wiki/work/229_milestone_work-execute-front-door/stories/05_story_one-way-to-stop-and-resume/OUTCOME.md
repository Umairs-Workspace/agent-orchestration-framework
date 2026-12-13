# 229/05 · One way to stop and one way to resume — Outcome

## Delivered

### aof work stop
`aof work stop [<ref|range>]` drains a running loop or range at its next boundary and cancels the session in flight on a second request; with no ref it acts on each start declared on this node.

### aof work resume
`aof work resume [<ref|range>]` picks up whatever was started, an item's loop or a range, with `--reclaim` settling a dead loop's runs at once, `--cap` for a spent ceiling and `--hand-off` for the supervisor.

### A loop that runs one item
`aof work loop` carries no stop, resume, reclaim or hand-off switch (FF-22905); the desktop supervisor's runtime gate admits `work loop`, `work resume` and `work start` rows, and the Discord `/loop` actions call the lifecycle verbs.

### One run-lineage command
`aof work run-retry` is the one command that re-creates a run lineage; `work:resume` is declared by the work-loop lifecycle only.

## Gaps

### Stop and resume across a range's open lanes
- **Status:** open
- **Discharge condition:** a no-ref stop and a range resume read the runs inside the range's open lanes.
A member's runs live in its lane until merged, so a no-ref `aof work stop` during a CLI range answers "nothing to stop" and `aof work resume <range>` cannot tell running from halted (229 VERIFICATION F-05).
