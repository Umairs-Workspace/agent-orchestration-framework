# 08 · The loop runs a security review, a benchmark and an approval — build plan

## Mechanism

Each new step is one entry in 02's `planSteps`, and each one reuses a mechanism that already exists:

- **Security review** is code review's path in `cycle.mjs`, the same `settleCodeReview` lifecycle
  with a lens parameter. The drive's review phase composes its input with the lens named. The
  installed review procedure's loop-owned section reads the lens and runs only that one. The
  verdict is validated by the same `review-result.mjs` and stored with `lens`. Blockers enter
  `decideReviewGate` unchanged, so the shared bound (FF-22202) applies with no second cap.
- **Benchmark** is not a session. It is a bounded child process run in the shell, configured as
  `work.rubric` is configured. Read the key through one resolver in `loop-bounds.mjs` beside the
  others (FF-6901), and validate it before the run starts, so a bad key never costs a build. The
  result is written to a run of phase `benchmark`, which is what 03's gate reads.
- **Approve** is the existing loop ask (`ask.mjs`), the one that parks a run waiting in place. Its
  question text, its two options and the plan's reason are its payload. The answer is recorded on an
  `approve` run, which is what 03's gate reads. `--autonomous` never reaches it, because the ask is
  posted before the autonomous procedure is consulted.

## Verification step

In a scratch workspace, with a stand-in runtime:
- Give a story's plan `security-review` and make the stand-in reviewer return one Blocker. The loop
  must drive a fix and launch a second security review in a fresh session.
- Give a milestone `benchmark` with `work.benchmark` pointing at a script that exits 1. The loop
  must halt as `benchmark-failed` with exit code 1.
- Give it `approve`, and `aof work questions` must show the ask. Answering Reject must halt the item
  as `approval-refused`.

Then run `aof work status <milestone> done`. It must refuse while the approval is unanswered
(03's gate). If it accepts, the approve run's record is not where the gate reads it.

## Out of scope

- The plan gate at accept: 03 reads what this story records.
- A joint gate over a range: 04.
- Any step outside the closed vocabulary: out of scope by the SPEC.

## Known traps

- The review procedure is rendered into every runtime and both prompt versions. Change the source
  assets and re-render. The golden lane will name each rendered copy.
- `acd-loop-narrates-in-flight` checks that every new loop phase prints its narrate line. Add the
  three steps' lines, or it reds.
