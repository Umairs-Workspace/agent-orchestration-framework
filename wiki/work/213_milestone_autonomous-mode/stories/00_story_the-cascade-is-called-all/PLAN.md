# 213/00 · The cascade is called `all` — build plan

## Mechanism

The cascade enters the loop in one place, the engine's `isWholeItemCascade` result, which spreads
an act key onto a milestone's break-down drive. From there it rides `drivePhase`'s option bag, then
either the in-process lend (`ctx.loopDrive`) or the child's argv (`drivePhaseInChild` →
`spawnLaneDrive` → `--all`), and ends in `phaseCommand`'s ` --all` suffix. Rename it at every hop in
one pass, following the value rather than grepping the word: the act key, the parameter, the lend
key, the child parameter and the two locals in `drive.mjs` that read `input.all` or the lend.

The slots are a separate, mechanical rename: the marker in `refine.md` and the Codex
`workflow.md`, the `slot` of four manifest members in the practice's `bundle.json`, and the
`fragment:` marker in each of its four refine fragments. The render matches a fragment to a slot by
that id, so a half-done rename shows as a fragment that renders nowhere.

Comments that say "autonomous" about the cascade are rewritten to say `all` or "the whole-item
cascade", so the next reader does not reintroduce the old name.

## Verification step

Run the golden harness for `work-init` and `work-update` with `AOF_GLOBAL_HOME` isolated, plus the
off-renders control and the three loop suites the story writes: every golden must pass unchanged.
Then `aof work drive refine <a milestone with no stories> --all --dry-run --json` must answer the
same `command` it answered before the change.

A wrong build shows as a golden diff in a rendered `refine.md` (a fragment that lost its slot
renders as missing prose), or as a `--all` that stops reaching the child's argv.

## Out of scope

- The new `--autonomous` flag — 04. This story must leave no `autonomous` binding in the loop.
- `work.autonomous.*`, `loop:autonomous-cascade`, the mesh phase — the SPEC keeps them.

## Known traps

- `loop-command-refusals.test.mjs` asserts on the lent key by name (`calls[0].autonomous`); it
  must read `calls[0].all`, or it passes vacuously on `undefined === true` being false.
- The re-entry path in `cycle.mjs` (`reenterStandingAsks`) recomputes the cascade from the
  declaration; rename its local too, or FF-21301 will find it.
