# 213/04 · The loop carries `--autonomous` to every phase — build plan

## Mechanism

Copy the path 143/01 cut for the loop's `refine` mode, and avoid the hole its retrospective
records (R1: a retry lost the flag). The flag enters at `aof work loop`'s option parsing, lands on
`resolved`, and `declarationFor` writes `autonomous: true` only when it is on, so every existing
declaration serialises unchanged. `resolveLoopResume` gains the same explicit-wins,
absent-inherits rule it already applies to `refine`.

From there, never re-derive it: every drive builder reads `declaration.autonomous`. That is
`drivePhase` (first drive, retry, answer re-drive), the re-entry in `cycle.mjs`
(`reenterStandingAsks`) and the lane drive in `wave.mjs`, which calls `spawnLaneDrive` directly.
`drivePhase` forwards it beside `all`: on the in-process lend (`ctx.loopDrive.autonomous`) and to
the child (`spawnLaneDrive({ autonomous })` → `--autonomous` on the argv).

In `drive.mjs`, the door reads `input.autonomous || ctx.loopDrive?.autonomous`, refuses `review`
and `repair` with `drive-autonomous-phase` before any read, and `phaseCommand` appends
` --autonomous` after ` --all`. The same value goes into the session driver's options.

In `session-driver.mjs`, add the second producer text beside `NEEDS_INPUT_INSTRUCTION`, sharing
the sentinel by interpolation, and the second composed payload beside `WORKER_SESSION_INSTRUCTION`.
`resolveInteractiveDriverLaunch` picks one by `options.autonomous === true`; the default branch is
byte-identical. The comment-stripper constraint on these templates (no `//`, no `/*`) applies to
the new text too.

## Verification step

`aof work drive continue <a ready story> --autonomous --dry-run --json` answers a command ending
` --autonomous`; `aof work drive repair … --autonomous` refuses before minting. Then a two-tick
loop over a fixture range with `--autonomous`, killed after the first drive and resumed without
the flag: the run records' briefs and the spawn doubles' argv show `--autonomous` on the first
drive, the retry and the resumed drive. Run the cache-stable launch suite unchanged.

A wrong build shows as a resumed or retried drive without the flag, or as a diff in the
non-autonomous launch argv (a prompt-cache miss on every existing loop).

## Out of scope

- Parking a `uat-gate` — 06.
- What `/aof:refine`, `/aof:continue` and `/aof:verify` do with the flag — 03 and 05.
- The mesh assignment directive — it launches loops by declaration, which already carries the flag.

## Known traps

- `work-loop-declaration.test.mjs` pins the declaration's serialisation; it must stay equal for a
  loop without the flag.
- `acd-worker-driver-no-headless-print` strips comments from the whole of `session-driver.mjs`
  before scanning: a `//` inside the new template corrupts everything after it.
