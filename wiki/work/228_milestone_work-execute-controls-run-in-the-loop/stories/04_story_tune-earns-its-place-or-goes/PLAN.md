# 04 · Tune and the acceptor commit a proposal or are removed — build plan

## Mechanism

The story is a measurement, then exactly one of two outcomes. Measure first and record it, and
only then touch code.

The measurement reads `aof work tune --json` (about 17 MB, so always through a filter) and
`aof work acceptor --json`. Commit-eligible means the acceptor row is `eligible: true`: admitted,
evidence at or above the floor of 2 distinct sources, and no permanent obstacle. Measured at refine
on 2026-12-10, nothing is eligible. The one knob proposal (`work.loop.reviewRounds`) is already
admitted, because its value reaches a decision. It is refused at construction (`trial-unit-undeclared`)
and carries `patch-part-missing` (no `to`) and `no-step-proposed`. `accepted-items-absent` comes
from the rounds counter, which sees 420 items and no done item with an acceptance date. Establish
whether the corpus simply does not hand `acceptedAt` in, and record that.

On delete, the seam is the command registry. Remove `work:tune` and `work:acceptor` from command
core and assembly, then follow every import outward. A module goes when only tune or the acceptor
imports it. It stays when a surviving production module does, and the harness transitions' ruling
ledger is the known case. The package's export map and the suite registrations follow the deleted
modules. The arbiter record keeps its `parameter-tuning:` declaration and loses only the sentence
about a proposer and an acceptor.

On keep, nothing is removed. Verify's milestone close gains one step that reads tune's
commit-eligible count. The commit is proved in a scratch workspace, never in this checkout.

The verdict-surface suite asserts the branch that the observable surface shows, which is whether
`work:tune` is registered. It also asserts that the verdict recorded in the story's VERIFICATION.md
names the same branch, so the two cannot drift apart.

## Verification step

On delete, `aof work tune` and `aof work acceptor` answer unknown-command. `aof work loops validate`
is clean. The arch, grade and planning lanes pass, and nothing in them imports a deleted path. A
`git grep -n "work:tune\|work:acceptor" -- packages test` finds only delivered history. A suite
that still imports `@aof/work/tune/*` means the import sweep stopped early.

On keep, the scratch workspace's config changes and this checkout's does not.

## Out of scope

- Clearing the obstacles the wiring does not touch: trial units, a proposal's missing `to`, step
  naming. ADR-005 rejects wiring every obstacle.
- Renaming anything into the `controls` family. That is 05's work, and 05 lands last.
- `work:counters`. The watchers measure with it, and it is not the acceptor.

## Known traps

- Never run `aof work acceptor --commit` in this checkout. Use the scratch workspace only.
- `aof work tune --json` writes 17 MB to stdout. Redirect it to a file, then filter.
- Some suites mention tune only in prose comments. Those comments need no edit, so judge each suite
  by its imports and command ids, not by grep counts.
