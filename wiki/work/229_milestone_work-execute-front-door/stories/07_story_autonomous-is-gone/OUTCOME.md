# 229/07 · aof:autonomous is gone — Outcome

## Delivered

### No aof:autonomous
`aof:autonomous` is installed on no runtime and prompt version (FF-22907), while the `--autonomous` flag keeps its name and meaning, and the loop's probe says when decisions are settled from evidence.

### The names it left behind
The cascade is `loop:plan-cascade` with its watcher, the attempt ceiling is `work.loop.maxAttempts` read through its one accessor, and the mesh assignment phase that launches a loop is `start`.

### Old records and configs carry over
An old run's `loop:autonomous-cascade` and assignment phase `autonomous` read through the translation table, and `aof work update` rewrites `work.autonomous.maxAttempts` to `work.loop.maxAttempts` and moves the cascade's control records.
