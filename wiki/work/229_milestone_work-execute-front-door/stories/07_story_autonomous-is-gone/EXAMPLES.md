# 229/07 · aof:autonomous is gone — example map

## R1 · `aof:autonomous` is installed on no runtime, and the `--autonomous` flag stays
- E1 · After `aof work init` with runtimes Claude, OpenCode and Codex, no `autonomous` command, skill or workflow section exists [proposed]
- E2 · A consumer repository rendered by the previous aof: `aof work update` removes the generated `autonomous` files, and keeps and names a hand-edited copy [proposed]
- E3 · `aof work start 229 --autonomous --dry-run` and `aof work loop 229 --autonomous --dry-run` both accept the flag [proposed]

## R2 · The names it left behind are renamed
- E4 · `aof work controls show --id loop:plan-cascade` finds the shell's loop, and `--id loop:autonomous-cascade` finds nothing [proposed]
- E5 · `work.loop.maxAttempts: 5` lets the loop drive one step five times, and is the ceiling `aof work run-retry` applies [proposed]
- E6 · A milestone dispatched to a mesh worker carries the assignment phase `start`, and the worker launches its loop as before [proposed]

## R3 · Records and configs written before the rename carry over
- E7 · A run recorded with `brief.loop.id: "loop:autonomous-cascade"`: `aof work controls record` credits it to `loop:plan-cascade` [proposed]
- E8 · An assignment persisted with phase `autonomous`: the worker resolves it as `start` [proposed]
- E9 · A consumer config with `work.autonomous.maxAttempts: 4`: after `aof work update` it holds `work.loop.maxAttempts: 4`, and `work.autonomous` is gone because it is empty [proposed]
- E10 · A config that still holds `work.autonomous.maxAttempts`: `aof work loop` refuses as `config-key-renamed`, naming `work.loop.maxAttempts` [proposed]

## Questions
- Q1 · technical · defaulted ADR-007 · Is `work.autonomous` removed when `maxAttempts` was its only key? Yes. An empty object left behind would read as a setting.
- Q2 · technical · defaulted ADR-007 · Do the control records that declare `ceiling: [config:work.autonomous.maxAttempts]` follow? Yes. `autonomous-cascade`, `run-resilience` and `speed-thoroughness-autonomy` cite `config:work.loop.maxAttempts`.
- Q3 · technical · defaulted ADR-007 · Does `aof work update` move `.aof/controls/autonomous-cascade*.md`? Yes, under the lock's stale-file rule, as 228/ADR-006 §4 moved the registry. A hand-edited record stays and is named.
