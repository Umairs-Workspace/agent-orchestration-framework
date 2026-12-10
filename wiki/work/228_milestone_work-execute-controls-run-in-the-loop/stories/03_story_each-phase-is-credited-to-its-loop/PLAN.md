# 03 · Each loop phase is credited to the loop it runs — build plan

## Mechanism

The seam is the shell's `declarationFor` in the work-loop `loop` command. Every phase the shell
mints (refine, continue from the wave, the independent review and verify from the cycle, repair from
the halt path) already passes its `phase` through it, and it stamps the one literal
`SHELL_LOOP_ID` today. Replace that literal with the phase-to-loop table of ADR-004 §1, exported
from its own module, and have `declarationFor` look the phase up and pass both `id` and `parent`
to the engine's `buildLoopDeclaration`. The shell's own id stays exported, but it is read from the
table rather than spelt again, so the application binding and the suites that import
`SHELL_LOOP_ID` keep resolving.

`buildLoopDeclaration` appends `parent` as its last key, after the conditional `autonomous`,
`codeReview` and `execution` keys, following the additive rule every earlier key followed (102/00,
126/02, 141, 143). It checks `parent` for shape only, as `resolveLoopId` does for `id`: the engine
reads no registry.

The projection in work-graph's `record.mjs` keeps `declarationOf` and changes the grouping. For each
`loopRunId`, build one engagement for the shell, spanning every run in the loop run, exactly as
today, so a record made only of runs without `parent` renders byte for byte as before. Then build
one engagement per distinct inner `id` whose declarations name a `parent`, spanning only those runs.
`ranIds` then includes the inner loops, and "Declared, never ran" shrinks by itself. Coverage still
counts records.

## Verification step

Drive the shell in a fixture over a milestone with one story, as `loop-command-board-state` already
does, then read the story's runs back through `work:run-status` and project them with the shipped
registry. The continue run must carry `loop:build-to-green` with the cascade as its parent, and the
rendered record must name `loop:build-to-green` under "What ran". Then project 198's real run
records and diff the render against the one taken before the change: any difference means the
history rule broke.

The live outsider check is the `@manual` scenario. Loop a fresh, small item with code review on,
then run `aof work loop-record` on the story. If `loop:review-fix-rereview` is missing there, check
that the independent review phase actually ran before suspecting the projection.

## Out of scope

- Renaming `aof work loop-record` to `aof work controls record`: that is 05, which lands last.
- A separate `loopRunId` for each inner loop: rejected in ADR-004.
- Crediting the review lane inside a continue session: it has no declaration of its own.
- `aof work observe`: it reads `brief.loop.phase`, which does not change.

## Known traps

- `test/loop/loop-command-board-state.test.mjs` pins both the declaration's key list and the literal
  `const SHELL_LOOP_ID = "loop:autonomous-cascade";`. Both pins move with this story.
- `test/arch/mesh/acd-shell-loop-id-is-declared.test.mjs` is superseded by FF-22804, not deleted
  blindly. Its "exactly one shipped record declares the shell id" leg still holds for every id in
  the table.
- Seeded fixtures that hand-write `id: "loop:autonomous-cascade"` on a continue or verify run are
  history-shaped records. Leave them alone unless a test asserts what the shell mints.
