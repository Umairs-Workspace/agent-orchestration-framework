# 219/00 · Compare guard

## Mechanism

The schema gains three optional keys (ADR-001): `guard` (`provider` or `compare`, default
`provider`), `poll.intervalMs` (a positive integer) and `capabilities.dryRun` (an export name).
`loadBoardDefinition` resolves `dryRun` exactly as it resolves `accessProbe`, and the selected board
carries the resolved guard and interval. `boardCapabilities()` adds `dryRun`, and `observe` takes
its interval from the caller's option, then the definition, then `BOARD_POLL_INTERVAL_MS`. Copy the
schema to `schemas/` so the two stay identical.

The seam is `reconcileBoardItem`. Under `compare`, before a write to a linked ID it reads the item
inside the claim it already runs in. A revision other than `entry.revision` takes the existing
refusal branch: `classifyObserved` acknowledges an untracked change and retries once, and anything
else latches. The write then goes out with no `expectedRevision`, and the readback must match
before anything is acknowledged, as it already must. Record the revision the read saw on the entry
(for example `entry.writeWindow = { from, to }` once the readback is acknowledged), because the
poll needs it.

The poll keeps, per board ID, the foreign revisions the feed reported. Before the existing
classification, a foreign revision `r` with `from < r <= to` latches at `r` whatever the board now
shows: AOF's write overwrote that edit. A change after `to` goes through `classifyObserved`
unchanged, so a teammate's edit to the value AOF intends is acknowledged as on Azure (EXAMPLES Q1).
This is the precise reading of ADR-002's "newer than the acknowledged revision". The acknowledged
revision it means is the one AOF compared against before the write. It is ratified here, in the
contract, and ADR-002 is not reopened.

`resyncBoardItem` keeps read, write and read, and drops `expectedRevision` under `compare`. Its
existing `write == null` and `after.revision > before.revision` checks still decide verification.
`conflictError`'s deleted wording becomes provider-neutral.

## Verification step

Add a compare fixture board to `work-item-store.suite.mjs`: an in-memory board with a scripted feed
whose rows carry `foreign`, and a hook that lands a teammate's edit between AOF's read and its write.
Drive E5–E10 through the store's public `mutate` and `pollChanges`. Then run the 209/05 Azure and
alternate replays in `work-stream.test.mjs` and confirm that they pass unchanged and that the
Azure request log shows no read before a guarded write (E11). Use focused suite runs only.

## Out of scope

The Linear module and its feed (219/01). The first caller of `dryRun` (219/02). Measuring the real
window from read to acknowledgement (219/03).
