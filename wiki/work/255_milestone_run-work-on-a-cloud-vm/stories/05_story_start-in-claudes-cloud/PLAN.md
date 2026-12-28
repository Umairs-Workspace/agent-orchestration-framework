# 255/05 · Start an item in Claude's cloud — build plan

## Mechanism

The new code goes in a folder of its own beside `vm/`, so FF-06 can hold the whole route to one rule. It has a check, a start, and the first message
as one function that returns text, so a test can read it.

Every verb calls `open()` first today, which needs the `cloud` key and a pool. Make that lazy: a machine with no pool must be able to check, start and
list Claude runs. The run's record gets `where: "claude"`; a record without it is a VM's. `status` splits by that and asks the pool only when there is a VM
run to ask about.

The item is read and refused by the same function as for a VM. Move it out of `run.mjs` and leave its words alone except for "the VM gets". The GitHub
address and the git words that sign in with `gh` move out of the work repository's module for the same reason, or FF-06 cannot hold.

Order of a start: check, write the record, push, hand over the terminal. `exec` captures output, so handing over needs a second, small starter
with `stdio: "inherit"`, taken as an argument like `exec` is, so that tests never start a real `claude`. Test for a terminal on both standard input and
output. A run is `failed` only when `claude` ends with an error; then the branch goes, with a lease on the commit that was pushed.

`packages/cloud/src` is at its folder limit, so whatever is shared either replaces a file there or raises the limit with a reason.

## Verification step

In a test, a stand-in `claude` on the PATH writes down its folder, its arguments and whether it had a terminal. One start through the real command
table shows the branch in a bare repository, one call, and an untouched checkout. A wrong wiring shows as two calls, or as a branch when there was no terminal.

Then once for real, for the `@manual` scenario. It needs the operator's word first: it pushes a branch to GitHub and uses their plan. Pick a chore
that takes minutes. Write down whether `claude --cloud` came back to the shell by itself.

## Out of scope

- Progress, messages to a session, noticing a silent one, and collecting: 255/06.
- Writing the setup script and choosing the environment: 255/07. The check only reports.
- Starting without a terminal (ADR-009).
