---
doc: retrospective
promotionFrom: 1
---
# 244 · Every plan step is a verb an operator runs, and the loop runs the same verbs — retrospective

## R1 · Steps were added whose evidence only the loop could produce

**Kind:** mistake · **Area:** architecture · **Stage:** refine · **Owner:** architect · **Raised by:** operator · **Promoted to:** none

**What happened:** 229 added `approve`, `benchmark` and `security-review` as plan steps, and the
accept gate's evidence table read runs that only the loop wrote. A milestone built story by story
(software-factory 02) could then be accepted only by starting a loop or waiving the step, and every
refusal's remedy was `aof work start`.

**Why:** the steps were designed from the loop outward: the loop was the producer, and the gate
was written against the loop's records. The operator's rule, that the loop only sequences verbs an
operator can run, was never stated as a check on a new step.

**Lesson:** a new plan step, gate or evidence rule gets its operator verb first, and the loop calls
that verb. Review every gate's remedy text: it must name a verb that runs outside the loop.

**Refs:** software-factory 02 F-3, 229/ADR-003 §2, 229/ADR-004

## R2 · A required step was enforced on nothing, and no test noticed

**Kind:** mistake · **Area:** contract · **Stage:** build · **Owner:** architect · **Raised by:** product-owner · **Promoted to:** none

**What happened:** an acceptance-criteria milestone's plan could require `security-review`, a story
step. The milestone checks only its item steps, and a story with no plan ran and was accepted against
its default plan, so the requirement reached no one. Nine milestones in this repository required it.

**Why:** the scope rules and the "a story with no plan runs its default plan" rule were each right
alone. No test put a story-scoped step on a milestone plan with planless stories, so the gap between
them was never exercised.

**Lesson:** for every step, test that a requirement written anywhere a plan can hold it is enforced
somewhere. A requirement that no gate reads is worse than none, because it reads as covered.

**Refs:** `tasks/02_a-story-inherits-its-milestones-story-steps.feature`, `## Findings` F-03
