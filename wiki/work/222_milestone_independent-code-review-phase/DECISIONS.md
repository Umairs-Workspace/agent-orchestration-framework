---
doc: decisions
---
# Decisions

## D1 · How does the plan carry code review, and where is "on" recorded?

- **Settles:** 222/00 task00 R1, task02 E10
- **Decision:** Code review is a fourth, optional `review` phase of the execution envelope, present exactly when code review is on (a v1 envelope gains `phases.review`; a review on another runtime makes the plan mixed with its own `phaseExecutions.review`). A plan with code review on is always resolved and pinned. Whether it is on is a declaration key `codeReview: { on, source }`, appended before `execution` only when it says something a resume must keep: on, or off by `--no-code-review`. Off by default records nothing. The operator's word stays `code-review` / `codeReview`; the plan key is `review`, the phase `aof work drive review` already drives.
- **Evidence:** ARCHITECTURE.md#ADR-001; packages/work-loop/src/engine.mjs (`autonomous` is appended only when true — the precedent for a conditional declaration key); test/loop/loop-command-board-state.test.mjs and seven other suites pin the thirteen-key declaration shape; `aof work advise --show --json` answered `disabled` (session c421e9b8-8650-4bfb-8609-4e592633dfc1 2026-12-07T01:40Z)
- **Why:** ADR-001 asks for review as a phase of the execution plan that resumes with it, and for the declaration to record whether code review is on. A conditional key keeps every existing declaration and probe shape unchanged for the default (off) case, as `autonomous` did. No advisor was configured, so this was decided from the record.
- **Taken:** run 20261207T013212223Z-0000

## D2 · A declaration that recorded no code-review state: on or off on resume?

- **Settles:** 222/00 task01 E5
- **Decision:** A declaration with no `codeReview` key (written before 222, or started with code review off by default) resolves on/off as a fresh start would — current settings, or this resume's flag. Its review choice is the recorded continue choice, runtime included, and never the configured review model. The record is not rewritten.
- **Evidence:** ARCHITECTURE.md#ADR-001 ("Read a valid historical three-phase plan as a plan whose review inherits the recorded continue selection, including its runtime"; "do not rewrite historical records"); stories/00_story_review-execution-plan/tasks/01_pinned-plan.feature E5
- **Why:** E5 resumes a historical loop after the operator configured a review model and expects the resolved review to be the recorded Sol at medium. Reading the absence as "off" would leave no resolved review at all; reading it as "settings" gives the scenario its meaning while the pinned plan still wins every part of the choice.
- **Taken:** run 20261207T013212223Z-0000

## D3 · The task00 precedence outline, under the opt-in

- **Settles:** 222/00 task00 outline "Apply existing phase precedence"
- **Decision:** Its rows are read with code review turned on in settings (`codeReview: {}` for "only continue model and effort" and "only continue effort", the block's own parts for the other two).
- **Evidence:** stories/00_story_review-execution-plan/tasks/02_enable.feature E9; ARCHITECTURE.md#ADR-001 (opt-in paragraph)
- **Why:** E9 refuses a code-review effort when settings carry no `codeReview` block, so the "only continue effort + a code-review-qualified thinking flag" row can only mean a project whose code review is already on.
- **Taken:** run 20261207T013212223Z-0000

## D4 · Which runtime does code review run on?

- **Settles:** 222/00 task00 E3
- **Decision:** Its own `--runtime code-review=…`, else the owner of a `--model code-review=…` model, else `work.agents.codeReview.runtime`, else the owner of the configured review model, else continue's runtime. An unphased `--runtime` reaches refine, continue and verify only. A review on another runtime than continue inherits continue's effort (checked against its own runtime) and never continue's model.
- **Evidence:** ARCHITECTURE.md#ADR-001 ("A different review model can select a different runtime"; "Validate the effective combination against its own runtime"; "An unqualified `--model` or `--thinking` keeps its existing reach"); packages/execution/src/runtime-selection.mjs `refinementAdvisor` (an explicit runtime wins over the model's family)
- **Why:** The flag beats settings part by part, as for every phase; the advisor setting already ranks an explicit runtime over model inference; another runtime's model id cannot launch on this one.
- **Taken:** run 20261207T013212223Z-0000
