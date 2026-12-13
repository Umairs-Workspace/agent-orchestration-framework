# 04 · aof work start runs a plan, across items as well — build plan

## Mechanism

`work:start` is a work-loop descriptor beside `work:loop`, and its single-item path is thin:
1. With no plan, call `work:assess`.
2. When it answers `judgement: needed`, drive an `assess` phase. That is a fresh session typing
   `/aof:assess <ref>`, launched through the drive's existing session path as refine is.
3. Then hand the item to the loop's own `run`, which reads the plan (02).

A dry run stops after step 1's dry form and never reaches step 2.

The range path is new, and it lives in its own module, not in `loop.mjs` (2,376 lines). The
assessment builds the range plan:
- edges from `depends`, read through the existing dependency reader;
- coupling from the graph-impact port over each member's stories' declared `files:`;
- a decision node after each spike that a member depends on;
- a gate node on `--joint-gate` or on a model's addition.

`validatePlan` gains the node kinds and their rules.

The executor walks ready nodes:
- An item node is a child loop in a worktree lane. It uses `child-drive.mjs` and the dispatch
  bound, as story waves already do.
- A decision or gate node is the loop's existing ask, a park that waits in place. Under
  `--autonomous`, a decision node instead drives one session that reads the Finding and writes a
  DECISIONS.md entry.

The range has its own declaration, so 05's `resume` can pick it up.

The joint gate is enforced at accept through 03's plan gate. A member's plan names its range, and
the gate refuses while the range's gate node has no Approve recorded.

## Verification step

Build a scratch stream: a spike, a milestone that depends on it, and two independent milestones
whose stories' `files:` do not overlap. Run `aof work start <range> --dry-run`. The plan must show:
- the spike, then a decision, then its dependent;
- the two independent milestones in parallel.

Change one independent milestone's `files:` to import the other's module, then re-run. The two must
now be sequential, and the edge reason must name both files. If they stay parallel, the coupling
read is not reaching graph impact.

## Out of scope

- Removing `--hand-off-start` from `aof work loop`: 05.
- Parallelising stories inside one item: the existing waves already do that.
- Any node kind beyond the four: out of scope by the SPEC.

## Known traps

- Graph impact reports `present: false` for a file it does not cover. That is unknown coupling, not
  no coupling: draw it sequential.
- A member already `done` before the start is skipped, not re-run. Its node counts as complete.
