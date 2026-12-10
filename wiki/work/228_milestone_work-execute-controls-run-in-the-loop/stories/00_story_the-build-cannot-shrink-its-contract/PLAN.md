# 00 · A build cannot reach review by shrinking its own contract — build plan

## Mechanism

Three seams, in the order the data moves.

The base is written by a third `run.started` reactor beside `advance-status` in the work package's
effects module. It skips the same phases that reactor skips (repair, review) and any item that is not
a story. For a story with at least one task `.feature` and no `refs/aof/ratchet/<ref-slug>`, it builds
a commit object from the working tree with a throwaway index (`GIT_INDEX_FILE` in a temp dir,
`git add -A`, `write-tree`, `commit-tree -p HEAD`, `update-ref`), so the operator's real index is
never touched and ignored files stay out. Keep the git calls in a small module of their own; the
reactor stays a few lines.

`resolveRatchetBase` in the ratchet command gains the middle rung: supplied, then the pinned ref
(`rev-parse --verify`), then the existing first-parent walk. The pure engine is not touched: a
snapshot base reports as `resolved`, and its commit is the ref's commit.

The status verb runs the ratchet on a story's `in-progress → in-review`, beside the other door
checks and before `transitionItemStatus`, so a refusal writes nothing. It calls the registered
`work:ratchet` command through the same injected-service style the verb already uses for doctor and
runs (add one dependency to `createItemStatusCommand`), never a second copy of base resolution.
A fired leg after discharge refuses with that leg's own finding code and its paths; an unresolved
base refuses with `ratchet-base-unresolved` and a message naming `--base`. A `--base` that would
replace a pinned snapshot needs `--base-reason`, written into the story's record the way
`--gate-override` is (228/00 Q1). The `done` move on a story
deletes the ref after the transition is written.

In the loop, the shell's own post-review move in `cycle.mjs` (`actOnCodeReview`, the `promote`
branch) calls `work:status … in-review` with `ifApplicable`, which catches only
`status-edge-not-applicable`. A ratchet refusal there must turn into a fix round back to `continue`,
carrying the refusal as its finding, through the existing `pendingFixes` transport. Without code
review, the continue session's own move is refused, the story stays `in-progress`, and the existing
build ladder re-drives it; no loop code changes on that path.

## Verification step

In a scratch repository: author a story with one feature of three executable scenarios, run
`aof work run-start <ref>`, and check `git rev-parse refs/aof/ratchet/<slug>` resolves. Delete one
scenario, then `aof work status <ref> in-review`: it must refuse with `ratchet-contract-shrank` and
leave `STORY.md` at `in-progress`. Restore it and the move succeeds. Then `done` and check the ref is
gone. A move that succeeds on the deletion means the verb is not reaching the ratchet, or the
reactor snapshotted after the edit (check the snapshot's tree with `git ls-tree`).

Then drive the loop fixture with code review on and a clean review over a shrunk contract: the next
act must be a build fix, not a thrown error and not `verify`.

## Out of scope

- Counting `@manual` scenarios in the contract leg: a new control (SPEC out of scope).
- Pushing `refs/aof/` between nodes: ADR-001 keeps snapshots local.
- Taking snapshots for stories already in flight: they use `--base` or their history.
- The rename of the family's verbs: 228/05.

## Known traps

- A refine run is also a `run.started`. A re-refine of a story whose tasks exist takes the snapshot
  before its own edits (EXAMPLES Q3); E16's answer is how such a story reaches review.
- `ifApplicable: true` on the shell's in-review move does not swallow the ratchet refusal. Today an
  uncaught throw there aborts the cycle.
- The move is the ONLY seam: do not also call the ratchet from `continue.md` or the shell. The prompt
  change is one sentence saying the move runs it and what to do on a refusal.
- `git commit-tree` needs an identity in CI; pass `-c user.name`/`user.email` defaults when absent.
