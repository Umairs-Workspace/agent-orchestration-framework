# 242 · A gate the runner refuses to start records no verdict, and a gate naming no failure never hides a named pass — Outcome

## Delivered

### A gate program can decline to run
A regression gate whose program prints `# refused - <reason>`, and ran nothing, is refused `regression-gate-runner-refused`, writes no row and no test record, and leaves a `not-finished` row resumable.

### A gate that answered nothing never hides a named pass
A gate test record that names no failing case is skipped when `aof test --suggest` reconciles a suite, so the suite's newest named run is judged instead.

## Assumptions

- **The runner prints the line** — a project's gate program must print `# refused - <reason>` beside its failing TAP point; a runner that does not is still recorded red.
- **The refusal names one point** — the line is honoured only when the run's only TAP point is the failing `test-gate: <reason>` point and no runner report exists in the gate's scratch folder.

## Gaps

### The refusal protocol for runners other than `test-gate`
- **Status:** open
- **Discharge condition:** `ranNothing` accepts any single failing point that names the reason, and a test double with another runner name passes.
Only a runner whose failing point is named `test-gate: <reason>` can decline a gate; AOF's own sharded runner and other projects' runners cannot.
