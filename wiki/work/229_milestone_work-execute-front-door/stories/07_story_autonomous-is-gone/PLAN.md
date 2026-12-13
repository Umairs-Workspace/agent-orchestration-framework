# 07 · aof:autonomous is gone — build plan

## Mechanism

This is a deletion plus three renames, all riding the mechanisms 06 built.

- **The deletion** follows 01's removal of `loop-diagram`. Remove the command asset, its bundle and
  manifest entries and its Codex section. Then re-render this repository, and let
  `aof work update`'s stale-file rule remove the generated copies elsewhere. The advisor
  fragments' `autonomous.consult` slot belongs to the `--autonomous` flag, not to the command:
  leave it.
- **The registry rename** is two `git mv`s under `packages/acd/assets/controls/`, the `id:` lines (`loop:plan-cascade`, `watcher:plan-cascade-watcher`),
  the bundle members, and `SHELL_LOOP_ID` in the phase-to-loop table (FF-22804 keeps it one home).
  The `ceiling:` citations in three records follow the key.
- **The key rename** goes through the one resolver FF-6901 already holds the key to, and
  `EXISTING_CEILING_CONFIG_KEYS` in the registry. Then the doctor's `cap-declared` check. It adds one
  row to 06's renamed-key table, plus the "drop the parent when empty" rule.
- **The assignment phase** is one member in `ASSIGNMENT_PHASES` and `ASSIGNMENT_LOOP_PHASE`, plus
  the continue door's milestone mapping. The translation table gains the old `autonomous` →
  `start` and `loop:autonomous-cascade` → `loop:plan-cascade` rows.

## Verification step

`aof work controls record 228` must credit the cascade's runs to `loop:plan-cascade` while the
record files still say `loop:autonomous-cascade`. On a scratch consumer, `aof work update` must
rewrite `work.autonomous.maxAttempts` and remove `.aof/controls/autonomous-cascade.md`. Then
`grep -r "aof:autonomous"` over `packages/` and the rendered runtime folders must find nothing. If
it does, FF-22907 is not looking where the renderer writes.

## Out of scope

- The `--autonomous` flag, the autonomous decision procedure, and `AOF_RUN_ID`-driven sessions:
  they stay.
- Archived documents and delivered features that mention `aof:autonomous`: history (ADR-007 §5).

## Known traps

- The loop's autonomous-flag suite and `acd-loop-autonomous-single-home` prove the flag, not the
  command. Keep them green, untouched.
- The golden lock files list the controls' member hashes. Let the golden lane name them.
