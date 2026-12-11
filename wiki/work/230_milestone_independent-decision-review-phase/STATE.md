---
doc: state
---
# 230 · The loop runs an independent decision review after refine decides, on either runtime, with its own model — State

## Progress

To be broken down.

## Notes & decisions in flight

- 2026-12-11: captured by the operator's decision, after ai-workforce-platform's company-portal
  coupling (its 13/feedback/2026-12-10) passed every aof gate. Operator decisions recorded with it:
  - "more rules" is not the answer: a rule written after each mistake is retroactive;
  - the gap is in the decisions, and both prompt versions' architecture guidance only records and
    checks conformance to decisions; nothing judges them;
  - decision review is a step "in the same light as" code review (222): configurable, and run on a
    more capable model, such as Codex.
- 2026-12-11: it depends on 229, because 229 renames what this milestone touches (operator's
  decision). Adding `decision-review` to 229's step vocabulary is therefore this milestone's scope.

## Verification

- [ ] `@executable` suite green
- [ ] Fitness functions green
- [ ] `@manual` signed off
