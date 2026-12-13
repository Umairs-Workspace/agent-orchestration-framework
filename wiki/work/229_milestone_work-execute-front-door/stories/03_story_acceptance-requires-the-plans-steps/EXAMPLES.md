# 229/03 · Acceptance refuses an item until its required steps have run — example map

## R1 · A story is not accepted while a per-story step its plan requires has no passing record
- E1 · Story 229/03 whose plan requires `security-review`, with no security-review run: `done` is refused as `plan-step-missing`, naming `security-review`, the plan's reason and `aof work start 229/03` [proposed]
- E2 · The same story with a clean security-review verdict for its current change: `done` is admitted [proposed]
- E3 · A clean verdict recorded for an earlier change, after which the story was built again: refused [proposed]
- E4 · A story with no `plan.json`: `done` is admitted exactly as today [proposed]
- E5 · A story built by hand with no loop run, whose plan requires `security-review`: refused the same way [proposed]

## R2 · A milestone is not accepted while an item step its plan requires has no passing record
- E6 · A milestone whose plan requires `benchmark`, with no passing benchmark run: refused, naming `benchmark` [proposed]
- E7 · A milestone whose `approve` was answered Reject: refused, naming `approve` [proposed]
- E8 · A milestone with a passing benchmark and an approval recorded: admitted [proposed]

## R3 · A plan's `code-review` is owed through 222's gate, never checked twice
- E9 · A story whose plan requires `code-review`, in a project with no `work.agents.codeReview`, and no clean pass: refused as `code-review-missing`, naming the plan as the source [proposed]

## R4 · Only the operator skips a step, always with a reason, and an approval is never skipped
- E10 · `--skip-step security-review --skip-reason "pen-tested by the vendor on 2026-12-01"`: admitted, with the reason written under `## Plan steps skipped` in the story's record [proposed]
- E11 · `--skip-step security-review` with no reason: refused as `step-skip-reason-required`, and nothing is accepted [proposed]
- E12 · `--skip-step approve --skip-reason "I approve"`: refused as `step-not-skippable`, naming `aof work answer` [proposed]
- E13 · `--skip-step benchmark` on a story: refused as `step-skip-misplaced`, because `benchmark` runs on the item [proposed]

## Questions
- Q1 · technical · defaulted ADR-004 · What counts as a passing record for each step? A clean `security-review` verdict bound to the current change, a `benchmark` run whose result is pass, and an `approve` run answered Approve.
- Q2 · technical · defaulted ADR-004 · Can a skip name two steps at once? Yes. `--skip-step` repeats, and one `--skip-reason` covers them all.
- Q3 · technical · defaulted ADR-004 · Is the plan read from the working tree or from HEAD? The working tree, as every other gate in the verb reads it.
