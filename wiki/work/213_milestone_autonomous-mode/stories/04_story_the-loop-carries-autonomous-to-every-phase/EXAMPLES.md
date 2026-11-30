---
doc: examples
---
# 213/04 · The loop carries `--autonomous` to every phase — example map
<!--
Drafted at refine's discovery beat, 2026-11-29. Struck because the record answers them: that the
flag is kept on the loop's saved settings so `--resume` inherits it, that the loop adds it to every
phase command, and that the NEEDS_INPUT instruction becomes "completely blocked" (SPEC Scope, loop
bullet); that a loop without it is unchanged (SPEC: a flag only). Relabelled technical: which
phases take it, whether a resume can turn it off, and how the worker's text is chosen.
-->

## R1 · An autonomous loop tells every phase it drives
- E1 · `aof work loop 213 --autonomous` driving story 213/00's build: the session is typed "/aof:continue 213/00 --solo --autonomous" [proposed]
- E2 · The same loop breaking milestone 213 down under `work.loop.refine: whole-item`: "/aof:refine 213 --solo --all --autonomous" [proposed]
- E3 · The same loop handing a halt to a repair: "/aof:repair 213/00 <hand-over>", with no --autonomous [proposed]

## R2 · The choice survives every re-drive
- E4 · Story 213/00's build fails retryably and is re-driven: the retry is typed with --autonomous [proposed]
- E5 · `aof work loop 213 --resume`, typed without the flag, of a loop started with it: every drive carries --autonomous [proposed]
- E6 · `aof work loop 213 --resume` of a loop started without it: no drive carries --autonomous [proposed]

## R3 · An autonomous session stops only when it is completely blocked
- E7 · An autonomous drive's worker launch appends text that says to stop only when completely blocked and names access, a contradiction, an irreversible action, a @uat sign-off and a question nothing bears on [proposed]

## R4 · Without the flag, nothing changes
- E8 · `aof work loop 213` driving 213/00's build: "/aof:continue 213/00 --solo", and the worker launch's argv is byte-identical to today's [proposed]

## Questions
- Q1 · technical · defaulted ARCHITECTURE.md#ADR-005 · Which phases take the flag? (refine, continue and verify; review and repair refuse it at the door.)
- Q2 · technical · defaulted ARCHITECTURE.md#ADR-005 · Can a resume turn it off? (No: the flag is boolean, explicit wins only to turn it on, and a loop started without it is resumed without it.)
- Q3 · technical · defaulted ARCHITECTURE.md#ADR-005 · How is the worker's text chosen? (By the drive's own flag at launch; one text each, never a merge.)
