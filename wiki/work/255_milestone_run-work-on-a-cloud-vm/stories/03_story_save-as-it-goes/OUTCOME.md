# 255/03 · Save the work as it goes — Outcome

## Delivered

### Every worktree and stash is saved every two minutes
A save is pushed to the run's own branches. It never moves HEAD, the index or a branch the loop uses, and it never pushes the Claude token.

### What a save cannot hold is named
A git repository inside the work, a file or folder git cannot read, and a file kept by Git LFS are named, and the rest is saved.

## Gaps

### Files that `.gitignore` leaves out
- **Status:** open-by-decision
- **Discharge condition:** someone needs one of them back from a run.
They are never saved, and go with the VM. The README says so.
