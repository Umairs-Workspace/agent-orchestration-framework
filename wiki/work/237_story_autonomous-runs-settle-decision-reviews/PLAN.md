# 237 · An autonomous run revises challenged decisions itself — build plan

## Mechanism

**F-49 (tasks 00, 01).** The seam is the waiting branch of `recover` in the decision coordinator.
When it runs in `loop` mode with the loop's `autonomous` flag, a review it has just launched with
attempts remaining has its findings persisted as `return` answers. Mark each answer as the run's
(`by: "autonomous"` and the loop run id), never as an operator answer. Then close the resolution as
`returned`, exactly as an operator's all-return does today. A finding that already has a parked ask
is left alone (D1, E5). `reviewBoundary` in the loop shell must then continue on `returned` after a
refine turn too (`after === true`), but only for an autonomous loop. Today that case halts. The next
refine drive already receives `--revise-decisions` from the drive's `refineInstruction`. The
findings themselves also need to reach that refine's brief.

The attempt count (D2) lives in `decisionSubject`'s `used`, which today counts the current revision
only. Walk back through the resolution runs whose progress is `returned` by the run's own answers,
and sum the reviews of each revision in that chain. A revision reached by an operator's answer ends
the walk. The coordinator's exhaustion check then reads the chained count. When the review that
spends the last attempt still reports findings, take today's parking path instead of the
autonomous return (D3), and name the spent attempts in the message.

**F-48 (task 02).** On a fresh start (`input.resume !== true`), after `loopRunId` and `startedAt`
are fixed and before the first `reviewBoundary` or act, mint one run on the scope's item. Use
`transitionRunStart` with `{ phase: "loop-start", loop: declarationFor({ ...resolved, loopRunId,
phase: "loop-start", cycle: 1, startedAt }) }`, then complete it `done` at once. The coordinator's
`decision-checkpoint` run is the pattern. Every reader (`readLoopDeclaration`, `resumeTarget`,
`startsOnNode`) then finds the declaration unchanged.

**Halt output (task 03).** Make `question()` in the coordinator the one renderer, with labelled
lines and then the commands. In `reviewBoundary`, print it once: stop narrating `answer.message`
before `reportLine`, or stop passing it as a halt fact. Do one, not both.

## Verification step

Drive the loop in-process, as the 230/06 cases in `test/loop/review-stays-cold.test.mjs` do, with
a reviewer fixture whose first report has findings and whose second is clean. Under
`--autonomous` the loop must reach a build drive with no answer supplied, and the owner's runs must
show review, resolution (`returned`, answers by the run), refine, review and build, in that order.
Then repeat with a 2-attempt budget and a reviewer that never comes back clean. It must halt with
the second review's finding parked, not with a third review. A failure looks like a third review
run, or no review at all after the revision: the count reset, or the boundary halted on `returned`.

For F-48, start a fixture loop that halts at the decision gate, then call `work:resume` on the same
ref. It must not throw `resume-not-started`, and the resumed state must carry the first
`loopRunId`.

## Out of scope

- An interactive `aof:refine --autonomous` checkpoint, and a direct `aof work drive
  decision-review`. Both keep stopping for the operator (D1, E8).
- Resuming halts recorded before this change (E12). Making `decision-checkpoint` a fallback
  declaration would be a second reader of loop state.
- Liveness of a loop between its start record and its first phase run. This is the same window
  that exists between any two phase runs today.

## Known traps

- `run-start.mjs` refuses decision phases from the public CLI. `loop-start` is minted through the
  transition service in-process, never through `aof work run-start`.
- m230/FF-23006's regex pins the operator guard's spelling in the coordinator. Keep it, and extend
  that suite for FF-23701 rather than starting a new suite.
- Never run these suites without `AOF_GLOBAL_HOME=$(mktemp -d)`, and never bind ports 4181 to 4183.
