# Self-learning harness

**In stream · 12 December 2026**

Can a fresh session avoid a mistake its predecessor made, even if it never retrieves
the incident report? Start with one operator correction and prove the answer in a clean
checkout before adding another model to the workflow.

| Milestone | What the operator can observe | Requires |
| --- | --- | --- |
| [231 · An operator correction becomes a regression check](../work/231_milestone_lessons-become-checks/SPEC.md) | The normal test run rejects the original defect and allows a legitimate example. | None |
| [232 · Relevant lessons reach Claude and Codex before they decide](../work/232_milestone_lessons-guide-agents/SPEC.md) | The right lesson appears before a relevant decision on either runtime. | 229, 231 |
| [233 · New evidence can reopen an accepted decision](../work/233_milestone_challenge-inherited-decisions/SPEC.md) | A live contradiction reopens only the affected choice. | 230 |
| [234 · A fresh evaluator proposes prevention from the evidence](../work/234_milestone_independent-retrospective-evaluation/SPEC.md) | A second model explains a missed failure and proposes a check or guidance. | 232 |
| [235 · The operator can tell whether a guardrail still works](../work/235_milestone_guardrail-effectiveness/SPEC.md) | Replay shows missed failures, false alarms and the effect of a revision. | 233, 234 |

**Suggested first release.** Deliver 231 and 232 for operator feedback. Start 233 as soon as
[decision review](../work/230_milestone_codex-v2-and-independent-reviews/SPEC.md) is available.
It can proceed independently of 231 and 232. Milestone 234 can start once 232 lands.
Milestone 235 brings both branches together.

## Two cases to keep distinct

The two December feedback reports from `ai-workforce-platform` milestone 13 supply the examples.
Use small, fictional counterparts for portable tests.

- **Who owns the data?** The platform kept one customer's manifest in its protocol package.
  A check should reject that dependency while allowing the customer to own the same manifest.
- **How do we know the interface exists?** Removing a wrapper exposed a call to a tool that
  the peer never served. The stand-in had copied the platform's own assumption. Check evidence
  from the peer before committing to the design. If contrary evidence arrives later, reopen
  the affected clause even if the reviewed ADR has not changed.

The project decides its own MCP policy. AOF can teach the transferable lesson about checking a
counterpart independently. Guardrail adoption stays project-local and requires operator approval.
Each milestone tests its own example. The final milestone adds ongoing comparisons across revisions.
