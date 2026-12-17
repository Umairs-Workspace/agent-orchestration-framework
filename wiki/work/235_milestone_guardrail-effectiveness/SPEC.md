---
type: milestone
number: 235
slug: guardrail-effectiveness
title: "The operator can tell whether a guardrail still works"
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-17
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
depends: [234, 233]
---
# 235 · The operator can tell whether a guardrail still works

## Objective

An operator can see which approved guardrails prevented a repeat, which missed one and
which obstructed legitimate work. The operator can repair, narrow or retire a guardrail
without losing the evidence that motivated it.

## Scope

- Replay a failure and a legitimate comparison against the same baseline with and without
  the guardrail. Withhold the later incident report, remedy and expected answers from the
  executing model. Keep unfamiliar comparisons out of the shipped instructions.
- For executable checks, record the failing and passing examples and verify the runner still
  selects the check. For guidance, compare actual decisions on Claude and Codex over repeated
  trials. Report misses, false alarms, inconclusive trials and added cost. Distinguish
  delivery of an instruction from a change in behaviour.
- When a failure recurs, show whether the control was absent, skipped, ineffective or
  overridden. Propose a repair before creating another rule. Detect missing targets and
  stale generated output. Restore recall eligibility when a promotion no longer protects
  the work, including a missing rule for just one runtime.
- Let the operator compare revisions, approve a narrower replacement, retire a rule or
  roll it back. Keep the original lesson and prior results. Protect evaluation cases and
  acceptance criteria from edits by the proposal author during comparison.

**Demonstration.** Remove an installed rule, bypass a test registration and introduce a
legitimate client-owned adapter. Diagnose each separately. Replay the stale ADR case after
a correction. Show whether the next session actually changes course. An inconclusive result
must remain visible.

**Outside this milestone.** Automatic changes to project standards, global rollout and
an approval policy based solely on model scores.

## Stories

- [ ] `00_story_protection-health` — Find a lapse in protection
- [ ] `01_story_paired-replay` — Measure the effect on a failure and a legitimate comparison
- [ ] `02_story_revision-review` — Compare, narrow and retire a guardrail

## Dependencies

`independent-retrospective-evaluation` supplies the evaluated proposals. `challenge-inherited-decisions` supplies evidence of decisions retained or superseded.
