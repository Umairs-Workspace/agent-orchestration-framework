---
type: milestone
number: 222
slug: independent-code-review-phase
title: "The loop runs an independent code review after continue, on either runtime, with its own model"
status: in-progress
owner: product-owner
created: 2026-12-06
updated: 2026-12-07
depends: [221]
schema: 1
aofVersion: 0.1.0
---
# 222 · The loop runs an independent code review after continue, on either runtime, with its own model

## Objective

When code review is turned on, the loop starts a fresh session after continue builds each story.
That session did not write the code. It reviews the story's change and reports findings without
fixing anything. It runs on Claude
or Codex, on a model chosen for review that can be stronger than the build's. Blockers it finds go
back to continue through the loop's existing review-and-fix cycle, with the same round limits and
the same stop when the Blocker count does not fall. Once code review is required, verify accepts a
story only after a clean code review, or when the operator skips it for that story with a recorded
reason. Code review is a story-level function: a milestone is never code-reviewed.

An operator could verify it by running a loop over a story under each runtime with code review
turned on. They would see a separate review session after the build, on the configured model. A
seeded Blocker would return to continue and be fixed, and the story would reach `in-review` only
after a clean review.

## Scope

In scope:
- **Opt-in, story by story.** Code review runs only when it is turned on: by a `work.agents.codeReview`
  block in settings (`{}` is enough), or for one loop run by `--model code-review=<model>[:<effort>]`.
  `--thinking code-review=<level>` sets its effort only when code review is on, and is refused alone.
  An unqualified `--model` never turns it on. `--no-code-review` turns a configured code review off
  for one run, and a resume inherits all of these. With code review off, the loop behaves exactly as
  it does today. The loop's start line and `--dry-run` say whether code review is on and how to turn
  it on. The user-facing name is `code-review` throughout, because "review" alone is ambiguous.
- **The reviewer is `aof:review`.** The existing command reviews without building or fixing. For an
  agent-built story its findings feed the loop's fix cycle. For an operator-built story (after
  `aof:manual` or `aof:teach`) they still go to the operator.
- **Code review on both runtimes.** `aof work drive review` runs on Claude as well as Codex. Today it
  refuses Claude with "The independent native review driver requires Codex".
- **A model for code review.** `work.agents.codeReview` takes an optional `model`, `runtime` and
  `effort`. Each part that is not set falls back to continue's, so `{}` reviews on continue's model in
  a fresh session.
- **The loop dispatches code review.** When it is on, the loop runs code review on each story as soon
  as continue's build of that story completes, before the story reaches the gate. Its Blockers are
  fixed through the existing `decideReviewGate` cycle, bounded by `work.loop.reviewRounds`, the
  `MAX_REVIEW_ROUNDS` cap and the non-decreasing-Blocker halt. The pass count is in the run record,
  so a restart does not reset it.
- **Verify requires it once it is required.** When settings carry `work.agents.codeReview`, or the
  loop run that built the story turned code review on, `aof work status <story> done` refuses a story
  with no clean code review for its current change (`code-review-missing`), and `aof:verify` stops on
  that refusal. `aof:verify <story> --skip-code-review "<reason>"` accepts it anyway and records the
  reason. A skip with no reason is refused. Only the operator gives it: the loop never passes it, and
  an autonomous verify reports the story as blocked instead.
- **Story refs only.** Code review and `--skip-code-review` take a story ref. A milestone ref is
  refused by both, with no run minted. A milestone's own accept needs no check of its own, because it
  already requires every story to be done.
- **Delivered by `aof work update`.** A project picks up the phase and the verify requirement
  through its normal update, with no per-repo steps.

Out of scope:
- **Code review of a milestone, at verify or anywhere else.** Code review is a story-level function;
  a milestone's diff is too big to judge as one change (operator, 2026-12-06).
- **Removing continue's inline review lenses in solo mode.** Whether the independent phase replaces
  them is decided once the phase has run in use.
- **New lifecycle statuses.** The loop tells "built, not yet reviewed" apart through its run records,
  not a new store status, so the store schema stays backwards compatible.

## Stories

- [x] [222/00 · Select and resume the review model independently](stories/00_story_review-execution-plan/STORY.md)
- [x] [222/01 · Review a story in a fresh Claude or Codex session](stories/01_story_independent-review-drive/STORY.md)
- [x] [222/02 · Require a clean independent pass before verify](stories/02_story_review-before-verify/STORY.md)
- [x] [222/03 · Verify refuses a story owed a code review](stories/03_story_verify-requires-code-review/STORY.md)

## Dependencies

- `221_milestone_refinement-and-continue-advisor`: the runtime and model routing to reuse for picking
  a review runtime, and its lesson that a child process an agent's tool call starts must not depend
  on a sandbox escalation (m221/F-01, m221/R1). The loop starts the review session, not an agent.
- The loop's review gate (`decideReviewGate` in `packages/work-loop/src/engine.mjs`) and the Codex-only
  review drive (`work:drive-review` in `packages/work-loop/src/commands/drive.mjs`) are the existing
  machinery this milestone extends.
