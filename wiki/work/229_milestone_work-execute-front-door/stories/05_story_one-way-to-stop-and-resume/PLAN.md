# 05 · One way to stop and one way to resume — build plan

## Mechanism

This is a re-homing, not new behaviour. `loop.mjs`'s `run` dispatches three switches to existing
handlers (`stopLoopCommand`, `handOffLoopCommand`, `handOffStartCommand`), and `resolveInvocation`
carries `--resume`/`--reclaim`. Each becomes the body of a lifecycle descriptor in work-loop's
contribution, beside `work:loop` and 04's `work:start`:
- `work:stop` wraps `stopLoop`;
- `work:resume` wraps the resume path with `--reclaim` and `--hand-off`.

The loop's input schema and argv then drop the five switches, and the CLI's unknown-flag answer
covers them. That is the same "delete the descriptor entry, let the CLI answer" move that 228/05
made for the family rename.

Resuming a range resumes 04's range declaration. Resuming an item resumes the item loop's. The
no-ref forms read the declarations on this node, the same reader `aof mesh status` uses.

The supervisor composes its relaunch with `argvFor`. It gains the lifecycle routes in place of
`--resume`, and the request files on disk keep their shape, so a request written before this change
is still honoured.

`work:resume`'s two faces in `@aof/work` fold into `work:run-retry`: the sweep (no ref) and the
lineage (ref). `run-retry`'s ref becomes optional. The old module's readiness renderer moves with
it, and the old descriptor goes. Callers are text: the prompts, the Codex workflows, and the
hand-off lines in `questions.mjs`, `run-complete.mjs` and `notify.mjs`.

## Verification step

On a scratch item, run `aof work start <ref>` with a stand-in runtime, then `aof work stop <ref>`.
The start must halt after the session in flight. Then `aof work resume <ref>` must finish it. Next,
run `aof work loop <ref> --resume`: it must be an unknown flag. Last, run `aof work run-retry` with
no ref: it must print the same sweep `aof work resume` printed before the change. If it prints a
usage error, the ref was not made optional.

## Out of scope

- Renaming `continue.md` to `build.md`: 06. Edit the re-entry text under today's file name.
- `aof work prototype --stop|--done|--abandon`: out of scope by the SPEC.

## Known traps

- `acd-loop-stop-request-single-home` pins where a stop request is written. The new verb must call
  the same writer and never write a second one.
- The golden baselines carry every rendered prompt that mentions `aof work resume`. Let a golden
  run name the remaining differences, rather than editing the baselines by hand.
