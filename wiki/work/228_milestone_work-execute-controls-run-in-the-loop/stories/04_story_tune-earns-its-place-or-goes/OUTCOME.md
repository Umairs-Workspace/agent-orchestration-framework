# 228/04 · Tune and the acceptor commit a proposal or are removed — Outcome

## Delivered

### Tune and the acceptor are gone
`aof work tune` and `aof work acceptor` are not registered commands, and their modules, bindings, suites and controls are deleted. The verdict that removed them (0 of 3 acceptor rows commit-eligible, 60 tune proposals behind 7 standing obstacles) is recorded in this story's VERIFICATION.md.

### What survives of the acceptor
The harness ruling ledger keeps `makeRuling` and its vocabulary, the store, `LEDGER_RELPATH` and `foldDispatchWorktree`, the parts the discord bot and the ledger still read.

### The verdict surface
`test/planning/tune-verdict-surface.test.mjs` ties the recorded verdict to the command registry and the shipped bundle, so neither verb nor any prompt mention can return without the verdict changing.

## Gaps

### Delivered stories cite the deleted files
- **Status:** open
- **Discharge condition:** the stream-wide `aof work validate` resolves a `reads:` path whose deletion a later item recorded, or those citations are amended under a rule that permits it.
17 `reads:` entries in delivered stories (127/01, 148/02, 153/05, 157/01, 157/02, 160/06, 160/10) name files this story deleted, so the stream-wide `aof work validate` reports each as a path that does not exist.
