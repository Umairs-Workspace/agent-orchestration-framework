---
doc: retrospective
promotionFrom: 1
---
# 222/00 · Select and resume the review model independently — retrospective

## R1 · A new loop flag and narrate line move pins the declared `files:` did not name

**Kind:** mistake · **Area:** process · **Stage:** refine → build (grade) · **Owner:** architect · **Raised by:** grader (`work:grade`, 9 of 2609 red) · **Promoted to:** none

**What happened:** The loop's new `noCodeReview` property and its code-review narrate line moved
FF-5508's and FF-12602's pins, the `work:loop` entry of
`test/fixtures/application/command-inventory.json`, the narration suite's in-flight class and the
shell's line bound. None was in `files:`. The build's first pass then put the loop-level cases in a
new `test/loop` file, and FF-11904 (the directory at its ceiling of 69) refused it at grade.

**Why:** Refine listed the modules the behaviour lives in, not the closed-schema controls that pin
every loop flag and every in-flight line. Those controls read source text, so an importer scan does
not reach them.

**Lesson:** A story that adds a loop flag or a narrate line names, in its `files:`,
`test/loop/loop-command-probe.test.mjs`, `test/arch/loop/acd-loop-narrates-in-flight.test.mjs`,
`test/arch/loop/acd-loop-level-l3-gated.test.mjs`, the command inventory fixture, and
`test/loop/loop-command-refusals.test.mjs` as the home for loop-level scenarios. It extends an
existing suite instead of adding a file to a directory at its ceiling.

**Refs:** ../../STATE.md (Feedback, 222/00); ../../VERIFICATION.md (222/00 evidence).

## R2 · A resume rule landed outside the owner of execution choices

**Kind:** near-miss · **Area:** architecture · **Stage:** build (review) · **Owner:** architect · **Raised by:** architect (solo review) · **Promoted to:** none

**What happened:** The code-review resume rule was first written in
`packages/work-loop/src/commands/runtime-invocation.mjs` as `resumedCodeReview`. FF-15402 names
`runtime-selection.mjs` as the one owner of execution choices and resume policy, and its pin did not
yet name the new rule. Review moved it to `resolveCodeReview(config, { recorded })` in
`execution/src/runtime-selection.mjs` and widened the pin; verify's red probe on FF-22201 showed the
pin now catches a second resolver in the loop.

**Lesson:** When a story adds a resolved choice to the execution plan, put its resolver and its resume
rule in `runtime-selection.mjs` from the start, and widen FF-15402's pin in the same change.

**Refs:** ../../ARCHITECTURE.md FF-22201; ../../VERIFICATION.md (Fitness functions).
