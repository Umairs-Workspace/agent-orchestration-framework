# 222/00 · Select and resume the review model independently — Outcome

## Delivered

### Code review is a pinned phase of the loop's execution plan
When code review is on, the execution plan carries a fourth `review` phase whose runtime, model and effort each inherit continue's part unless `work.agents.codeReview` or a `code-review=`-qualified flag overrides it, validated against that phase's own runtime before any session starts.

### Code review is off unless turned on
Code review is on only with a `work.agents.codeReview` block or `--model code-review=<model>[:<effort>]` for one run; an unqualified `--model`/`--thinking` never turns it on, `--thinking code-review=` alone is refused before a run is minted, `--no-code-review` turns a configured one off for one run, and the start line and `--dry-run` say which applies.

### A resume keeps the review choice the loop recorded
The loop declaration records `codeReview` when it is on or turned off by flag, a resume reads the recorded review choice back over later config edits and refuses a conflicting review model, effort or runtime override, and a historical three-phase declaration resolves its review to the recorded continue choice without being rewritten.

## Assumptions

- **One resolver owns execution choices** — `resolveCodeReview` and the plan's phase resolution live in `packages/execution/src/runtime-selection.mjs`, held there by FF-15402/FF-22201.
