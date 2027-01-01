# 255/05 · Start an item in Claude's cloud — Outcome

## Delivered

### `aof cloud claude run <ref>`
One command in a terminal puts the last commit on a new branch of its own on GitHub and starts a Claude cloud session that works on the item there. The operator's branch, index and files stay as they are.

### `aof cloud claude check`
It says whether a project is ready for Claude's cloud, what to do about each thing that is missing, which environment applies, and what aof cannot see.

### `aof cloud status` for Claude's sessions
A run in Claude's cloud is listed with the VM runs, with its branch, and with the session's link once a commit names it.

### `aof cloud vm run` and `aof cloud vm check`
The VM commands name their place too, and the old names say what to type instead.

## Assumptions

- **The Claude GitHub App covers the repository** — aof cannot see whether it does, and Claude may upload the folder instead.
- **The session does as its first message says** — nothing on its machine enforces the branch, the pushes or the rule not to wait for consent.

## Gaps

### A session that waits for the operator
- **Status:** discharged
- **Discharge condition:** 255/06 shows a run that has gone silent.
`status` shows "started" both for a session at work and for one that waits for an answer.

### A second real run, with the message that forbids tools that ask for consent
- **Status:** discharged
- **Discharge condition:** a real run has gone from start to end without a question.

### Bringing the work home
- **Status:** discharged
- **Discharge condition:** 255/06 has delivered it.
`logs`, `stop` and `collect` say that they work on a VM only.
