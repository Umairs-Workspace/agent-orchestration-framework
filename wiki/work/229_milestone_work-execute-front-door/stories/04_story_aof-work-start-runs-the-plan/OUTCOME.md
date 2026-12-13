# 229/04 · aof work start runs a plan, across items as well — Outcome

## Delivered

### The front door
`aof work start <ref>` assesses an item only when it holds no plan, drives `/aof:assess` only when the assessment asks for judgement, and runs the plan on the loop; `--dry-run` prints the plan and the run flags and starts no session, and `--hand-off` writes a start request for the supervisor.

### A range plan
`aof work start <first>-<last>` runs a range plan whose edges come from `depends` and graph impact, with unknown coupling drawn sequential; ready members run in parallel, each in its own worktree lane, never more at once than the dispatch bound.

### Spike decisions and joint gates
After a spike, a decision node asks the operator Go or No-go (under `--autonomous`, a session decides from the Finding and records it in DECISIONS.md), and `--joint-gate` holds every member at built-and-reviewed until the operator approves the set.

### A member's loop in its lane
A member's loop runs under a fuse sized from its plan, its own halt and remedy reach the range's answer and line, and a lane whose loop does not exit cleanly stays unmerged for a resume, which reads the lane's runs.

## Assumptions

- **A plan the fuse can size** — a member with no valid plan, or a milestone with no stories yet, is bounded only by the timer's ceiling (about 24.8 days).

## Gaps

### One lane close for ranges and waves
- **Status:** open
- **Discharge condition:** the range's lanes close through the wave's lane lifecycle, with its resume reconcile.
The range's lane close is a second, thinner copy of the wave's (229 VERIFICATION F-05).
