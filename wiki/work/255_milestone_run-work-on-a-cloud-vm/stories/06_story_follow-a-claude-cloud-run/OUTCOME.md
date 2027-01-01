# 255/06 · Follow a Claude cloud run and bring it home — Outcome

## Delivered

### `aof cloud status` and `logs` for a run in Claude's cloud
Each run is shown as `started`, `running`, `quiet`, `needs-you`, `stopped` or `done`, read from its branch on GitHub alone, with its newest commit, its question and its session's link. Looking sends nothing to the session.

### `aof cloud claude send <run> "<message>"`
One message of the operator's is queued in the run's session, word for word. The reply is read in the session.

### `aof cloud stop` for a run in Claude's cloud
It asks the session to push what it has and end, and says that a session waiting for consent does not read that.

### `aof cloud collect` for a run in Claude's cloud
The run's commits are on a local branch, risky changes and rewritten commits are named, and the run's branch is gone from GitHub unless something still needs it. `--pr` opens a draft pull request instead. The operator's branch, index and files stay as they are.

## Assumptions

- **The session does as its first message says** — one that never pushes, or never writes `Aof-Cloud: needs-you`, is only ever `started`, `running`, `quiet` or `done`.
- **Claude Code says "is archived" when a message goes to an archived session** — read in version 2.1.358. No archived session was tried.

## Gaps

### The environment a session starts in
- **Status:** open
- **Discharge condition:** 255/07 makes sure that a repository's own environment is used.
With no default environment set, or one made for another project, a run may have no `aof` and stop with a question. The check says only which environment applies.

### A question that is waiting for consent
- **Status:** open
- **Discharge condition:** something tells aof that a session waits for consent.
It shows as `quiet`, after 20 minutes without a first commit or an hour without a new one.
