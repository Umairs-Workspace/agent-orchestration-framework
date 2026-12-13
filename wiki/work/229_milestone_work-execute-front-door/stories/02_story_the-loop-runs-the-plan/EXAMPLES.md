# 229/02 · The loop runs an item's steps from its plan — example map

## R1 · The loop takes each next step from the plan, and an item with no plan runs today's loop
- E1 · Milestone 228 with no `plan.json` and no `work.agents.codeReview`: `aof work loop 228 --dry-run` prints the same probe it printed before this story [proposed]
- E2 · A story whose plan holds `code-review`, in a project with no `work.agents.codeReview`: after build, the loop runs an independent code review before the story reaches `in-review` [proposed]
- E3 · The same story run with `--no-code-review`: no code review starts, and the declaration records code review off [proposed]
- E4 · A chore whose plan is `build`, `verify`: the loop drives build and then verify on the chore, and never halts as `unmapped-item-type` [proposed]

## R2 · A step's own model and budget apply to that step only
- E5 · A plan whose `code-review` carries `model: opus`, run with `--model sonnet`: the code review runs on opus, and build runs on sonnet [proposed]
- E6 · A `build` with `budget.attempts: 1` whose first drive fails: the loop halts as `cap-exhausted` for that step, where the default ceiling would have allowed 3 [proposed]
- E7 · A resumed loop keeps the per-step model it started with, even when `plan.json` was edited in between [proposed]

## Questions
- Q1 · technical · defaulted ADR-003 · Does a plan step's model beat `--model`? Yes. The SPEC says "a plan may override them for one step", and it is read literally.
- Q2 · technical · defaulted ADR-003 · Does the loop re-read `plan.json` on resume? No. The steps and their overrides are pinned on the declaration at start, as 222 pinned code review (222/D1). A changed plan applies to the next start.
- Q3 · technical · defaulted ADR-003 · What does a chore's or a spike's verify drive run? The same `verify` phase on the item, as `aof:verify <chore>` does today.
