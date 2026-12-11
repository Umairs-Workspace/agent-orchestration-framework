# 228/00 · A build cannot reach review by shrinking its own contract — Outcome

## Delivered

### The contract snapshot
A story's first `run.started` pins its task features as a git commit under `refs/aof/ratchet/<ref>`, a renumber re-keys that ref, and the ref is dropped when the story reaches `done`.

### The ratchet on the status verb
A story's move from `in-progress` to `in-review` or to `done` runs the ratchet against the pinned snapshot and is refused while any leg has fired (`ratchet-contract-shrank`, `ratchet-closed-set-opened` and their kin). Clean, discharged and `unclassified` legs are admitted, and the unclassified findings travel on the result.

### A refused review goes back to the build
In the loop, a ratchet refusal of the move to `in-review` is a red build that takes the existing fix round, and repeated identical refusals halt as `no-progress` at `work.loop.buildNoProgressRounds`.

## Assumptions

- **A git work tree** — a project with no git, or a branch with no commit yet, is admitted as `skipped: not-a-git-checkout`; any other git failure refuses as `ratchet-git-unavailable`.
- **The snapshot exists** — a story whose build began before the reactor existed has no snapshot, and moves only with `--base <commit> --base-reason "<why>"`, which is recorded in its STORY.

## Gaps

### `--base` on an `in-review -> done` move
- **Status:** open
- **Discharge condition:** the status verb refuses `--base`/`--base-reason` with `ratchet-base-scope` on any move where the ratchet does not run.
The flags are accepted and ignored on `in-review -> done`, where the ratchet does not run because it already ran on the move to review.
