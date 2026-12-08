# 223 · A resume settles a dead loop's runs without waiting out the heartbeat window — Outcome

## Delivered

### Reclaim after a restart
A `aof work loop <scope> --resume` after a host restart settles this node's runs last alive before the boot instant at once, with no flag, and says why.

### Operator reclaim
`--resume --reclaim` (terminal), `--hand-off --reclaim` (a `reclaim: true` resume request the supervisor's relaunch honours) and Discord `/loop resume reclaim:True` settle every run the resumed loop left running on this node, while leaving another node's or another session's runs in place and naming each one.

### Reclaim guidance inside the window
A bare `--resume` inside the heartbeat window names each run it left, when that run becomes reclaimable, and the `--reclaim` that settles it now.

## Gaps

### A dead loop with no restart
- **Status:** open
- **Discharge condition:** the owner's pid is stamped on the run, so a resume can tell a dead process from a live one without a restart or the operator's word.
Without a restart and without `--reclaim`, a dead loop's runs still read as alive until the heartbeat window (`work.loop.heartbeatMs`) expires.

### A loop the desktop app is holding
- **Status:** open
- **Discharge condition:** `apps/desktop` releases a loop it holds after a duplicate-run exit.
A held loop restarts only from the app's Start or an app restart, which then applies the standing reclaim request.
