# 222/03 · Verify refuses a story owed a code review

## Mechanism

Read the requirement from settings and the building run's recorded plan (222/00), and the clean pass bound to the story's current change from the run records (222/02). Refuse `done` in `item-status.mjs` beside the regression gate's refusal, accept `--skip-code-review "<reason>"` for a story ref only and write the reason into the record, and refuse the flag without a reason or on a milestone. The run records reach the door through the injected `readRuns` seam other work commands already take, since `@aof/work` does not depend on the loop or execution packages. A clean whole-story `aof:review` of an operator-built story (manual or teach) records its verdict bound to the story's current change in the same shape the loop's code review persists (222/01), so the door reads one kind of pass whichever way the review ran (222/03 Q1). Update verify's Claude and Codex procedures to pass the skip through and to set the story aside under `--autonomous`, then regenerate the installed copies, manifest and goldens.

## Verification step

Drive the status verb over fixtures with and without the requirement, with fresh, stale and Blocker-bearing passes from the loop and from a hand-run `aof:review`, a `--no-code-review` building run under a settings block, and each skip form. Check the installed verify procedures name the flag and the autonomous rule, and run the regression-gate suite to confirm the milestone door is unchanged.

## Scope boundary

No milestone-level code review and no new lifecycle status. The milestone door keeps only its existing every-story-done and regression-gate checks.
