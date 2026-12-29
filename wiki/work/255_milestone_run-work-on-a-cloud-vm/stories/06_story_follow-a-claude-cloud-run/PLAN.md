# 255/06 · Follow a Claude cloud run and bring it home — build plan

## Mechanism

One function judges a run from what is known: its record, the commits on its fetched branch, the item's status there and the time. It takes no
process and no clock of its own, as `judgeRun` does for a VM, so a table can test it. `status`, `stop` and `collect` all ask it.

Read the item from the fetched commits, never from the operator's checkout: their copy of the item is older and may have moved. Its folder is found on the branch
by its number, wherever it is, because a session may archive it. The work package already has the folder pattern, the record document's name and the front matter reader.

Today the run's ref is moved by force on every look. Keep what a rewrite leaves behind under a ref beside it, or `collect` has nothing to name. When the
fetch fails, judge from that ref and add the reason. A collected run is judged from it too: its branch is meant to be gone, so that must not turn it into a failed start.

`send` and `stop` share one function. Give the message on standard input and ask for the JSON answer: a message that starts with a dash stays a message, and the refusal can be
read. Only "archived" means over. "Not found" is also what another account gets.

`collect` for a VM and for Claude share what is risky, placing the branch and opening the draft. Move those three out first, with the VM's tests still green, then write the
Claude side as a short module of its own. Removing the branch from GitHub is the last step, with the lease that a failed start already uses.

## Verification step

One test plays a whole run through the real command table, with a bare repository as GitHub and stand-ins for `claude` and `gh`: start, first commit, a
question, an answer sent, `done`, collect. Look at the state after each. A wrong wiring shows as a state that does not change, or as a branch that is on neither side at the end.

Then the `@manual` scenario. It needs the operator's word first, and their terminal: it pushes a branch, uses their plan and removes that branch again. It also closes
the gap that 255/05 left: a second real run, with nobody answering.

## Out of scope

- Noticing a question at once, with a hook in the repository: 255/07 may try it (ADR-010).
- Telling the operator anywhere but in the terminal, and showing cloud runs on the board: the milestone leaves both out.
- Two starts of one item in the same few seconds. Both are listed, and either can be collected.

## Known traps

- A commit's date is the session's word. One that cannot be read, or lies in the future, counts as old.
- Messages and file names come from the branch. Only the printing in the command table takes control characters out.
- Both source folders of the package are at their limit. Raising it needs a reason there.
