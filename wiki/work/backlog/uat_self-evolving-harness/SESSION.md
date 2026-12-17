---
type: uat
number:
slug: self-evolving-harness
title: "Can a fresh session avoid a previous mistake?"
status: not-started
owner: qa
depends: [231, 232, 233, 234, 235]
created: 2026-12-17
updated: 2026-12-17
schema: 1
aofVersion: 0.1.0
---
# Can a fresh session avoid a previous mistake?

## Scope

Accept [231](../../231_milestone_lessons-become-checks/SPEC.md), [232](../../232_milestone_lessons-guide-agents/SPEC.md), [233](../../233_milestone_challenge-inherited-decisions/SPEC.md), [234](../../234_milestone_independent-retrospective-evaluation/SPEC.md) and [235](../../235_milestone_guardrail-effectiveness/SPEC.md) together. The [first-run command](../../240_milestone_init-harness/SPEC.md) has separate acceptance criteria. This session can start from a normal AOF installation.

Entry requires all five milestones to be done. Exit requires recorded results for each lane, no unresolved blocker and an operator verdict. The operator chooses the real repository and runs the trial. Record the starting revision and installed runtimes before changing anything. Leave raw conversations and private project details in the selected environment. Keep the original correction and expected answer out of the fresh session.

## Plan

- [ ] Run one `aof test --all` regression sweep in AOF for the session. Record the commit, actual counts, skips and failures.
- [ ] Map the two manual scenarios below to the chosen project. Record any scenario that could not be exercised. Preserve a local reference to the lesson and decision receipts.
- [ ] Give the operator the evidence for a fresh decision, a legitimate comparison and a failed or uncertain trial. Record their judgement separately.

## Live / environmental checks

- [ ] Identify a real regression and a legitimate variation. Trace the correction to a fresh session with recall disabled. Check both cases. Verifies → 231/00 E1–E6.
- [ ] Trace a disputed project assumption to an effective decision. Check the brief and the generated instructions in independent Claude and Codex sessions. Include an unrelated task. Verifies → 232/00–02 and 233/00–02.
- [ ] [Compare printing, downloads and unfamiliar integrations](../../234_milestone_independent-retrospective-evaluation/stories/01_story_fresh-evaluation/tasks/00_fresh-evaluation.feature). Verifies → 234/01 E4 `@manual` and the proposal handoff in 234/02. Use an equivalent project decision and a held-out variation. Obtain explicit permission for the exact outgoing evidence before any external review.
- [ ] [Demonstrate the complete loop](../../235_milestone_guardrail-effectiveness/stories/02_story_revision-review/tasks/00_revision-review.feature). Verifies → 235/02 E4 `@manual`. Record outcomes and cost per runtime. Compare a missed failure and a legitimate use before and after a reviewed revision. Check rollback without disabling live controls.

Record evidence here with the environment, procedure, actual result, operator or agent and date. Distinguish live decisions from stand-ins and preserve inconclusive results.

## Acceptance judgment

- [ ] Can the operator trace a suggestion back to the original correction and explain why the existing protection failed?
- [ ] Did a fresh session make a better decision without seeing the answer? Would the operator keep, narrow or retire the intervention given its false alarms and cost?
- [ ] Can the operator decline or undo a change without losing the evidence?

## Findings

No findings recorded yet.

## Sign-off / verdict

Pending operator review.
