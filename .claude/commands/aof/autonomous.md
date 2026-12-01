---
aof-generated: true
description: Drives a milestone range through the code-owned loop shell, preserving the autonomous door while keeping sequencing, gates, retries, and stops in one enforceable home.
argument-hint: "<range — NN-MM or NN> [--max-attempts N] [--solo]"
aof-invocation: /aof:autonomous
aof-runtime: claude
---

<objective>
Drive the requested milestone range through the code-owned shell and report its result without
re-deriving any part of the drive in this prompt.
</objective>

<config>
Read `.aof/aof.config.json` → `work.agents`. Parse
`$ARGUMENTS` as follows:

- **range** — an inclusive `NN-MM` range or a single `NN`; pass it to the shell verbatim.
- **--max-attempts N** — forward `N` to the shell as `--cap N`. This prompt does not count attempts
  or state a fallback ceiling.
- **--solo** — force solo role execution for this wrapper session. Otherwise resolve the wrapper
  session's role-execution mode from `work.agents.mode`; an unset `work.agents.mode` resolves to
  solo. The flag governs only the roles this session plays itself; it does not reach the sessions
  the shell drives, which resolve their own mode through the chain below.

The argument hint and both admitted range forms remain unchanged.

The shell also honours `work.loop.concurrency`, a mode whose one home is `packages/contracts/src/loop-bounds.mjs`:
`sequential` (the default, and what an unset key means) drives one act per tick in the primary
checkout, while `refine_first` refines every story in the range first, then builds the ready
waves in worktree lanes, then runs the verify phase. It is read from `.aof/aof.config.json` and
is never passed as a flag; this prompt forwards nothing for it. Beside the mode, in the same home,
sits the loop's own `work.loop.dispatch.concurrency` — the bound on the lanes the loop runs
together, narrowing the workspace's `work.dispatch.concurrency` and never exceeding it — which
falls back to its workspace twin `work.dispatch.concurrency` when unset. The role mode of each
driven phase sits there too: `work.loop.agents.refine.mode` and `work.loop.agents.continue.mode`
(`solo` or `orchestrated`, composed onto the phase command by the shell's drive) override
`work.agents.mode` when set, and when unset fall back to `work.agents.mode`, then to `solo` — the
chain whose one home is `packages/contracts/src/agent-mode.mjs`.
</config>

<process>
Run `aof work loop <range> --level L2 --autonomous`. When `--max-attempts N` was supplied, insert `--cap N` immediately before `--autonomous`.
The `--json` form is a read-only probe and never launches work; do not add it to this command.

Launch it as one Bash call with `run_in_background: true`, never in the foreground. A drive runs
for hours, and the Bash tool's 10-minute limit ends a foreground call and the drive with it. Do
not poll its output and do not start a second copy: the exit notification re-invokes this session
when the shell ends, and that notification is the shell's return.

Do not re-implement the loop, the phase mapping, the gate, the retry or the stop conditions; they
are the shell's.

When the shell returns, read the output file the notification names, and quote its output rather
than calculating a second account. Report the items
the shell says it drove. If it halted, report the shell's stop id, the ref where it halted, and the
exact resume command it printed (`aof work loop <range> --resume`). End with the first item still
needing a human and that resume command. If it completed, report the accepted milestones the shell
named.
</process>

<output>
Report only facts supplied by the shell: driven items, accepted milestones, or the halt's stop id,
ref and exact resume command. Do not infer a phase, retry, gate result, stop reason, or progress
position independently.
</output>
