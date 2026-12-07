
# 00 · A board that cannot refuse a stale write is still guarded — Outcome

## Delivered

### A board definition declares its guard, poll interval and preview
The version 1 definition accepts three optional keys: `guard` (`provider`, the default, or `compare`), `poll.intervalMs` (default 5,000 ms) and `capabilities.dryRun` (an adapter export). The Azure and alternate definitions validate and replay unchanged.

### A `compare` board is read before every write to a linked item
Under `guard: compare`, shared execution reads the linked item before each write. A revision other than the acknowledged one is treated as a provider refusal: classified, retried once when no tracked field changed, otherwise latched. The write carries no expected revision, and its readback must match the desired values before it is acknowledged.

### An edit AOF's own write overwrote stops the workflow at the next poll
Each acknowledged write keeps a write window (the last 16 per item). A `foreign` observation that falls inside it latches the conflict whatever the board now shows. A change after the acknowledged revision is judged by its values, as on Azure.

### Conflict messages name no provider
A deleted linked item's conflict names "the board", not a provider's recycle bin.

## Assumptions

- **The adapter marks a foreign edit** — an overwritten edit is caught only when the adapter's `readChanges` reports it with `foreign: true`. A board whose change feed cannot name the editor leaves that edit unseen.

## Gaps

### An overwritten edit before a workspace's first poll
- **Status:** open
- **Discharge condition:** the feed position is seeded at publication, or write windows are judged on a compare-all poll (219/03 review close, handed back as a story shape).
A workspace's very first poll has no cursor and reports no feed rows, so a write window that opened before it is never judged.
