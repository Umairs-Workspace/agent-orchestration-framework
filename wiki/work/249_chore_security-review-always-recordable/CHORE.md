---
type: chore
number: 249
slug: security-review-always-recordable
title: "A story's security review can always be recorded without a waiver"
status: done
owner: developer
created: 2026-12-23
updated: 2026-12-28
depends: []
schema: 1
aofVersion: 0.1.0
---
# 249 · A story's security review can always be recorded without a waiver

## Intent

Operators keep being asked to waive a required security review that was done, or could have been. Three
defects cause it: sessions leave the review until acceptance, a run started without a phase counts as a
build but keeps no record of its change, and `--since` is refused whenever any build is recorded. Fix all
three, so that a waiver is the exception.

Evidence: seven waivers in three milestones across three projects, 20 to 22 December 2026. A milestone in
a fourth project would have added six.

## Definition of Done

- [x] `aof work run-start` says when a story's run names no phase, and the refine and review instructions
      name theirs, so neither is counted as the story's build.
- [x] `aof work drive review <story> --lens security --since <commit>` reviews a story whose recorded
      build has no capture or a stale one, and acceptance takes the clean verdict for that build.
- [x] `--since` stays refused when the recorded build still names its change, while a build is running, and
      when nothing has changed since the commit.
- [x] The refusal for a missing or stale change names `--since`, as well as a rebuild.
- [x] The build and start instructions run and record a required security review at each story's build.
- [x] The focused suites pass, and this change adds no failure to the `test/arch` controls.
- [x] `aof work validate` passes for this chore.

## Notes

The security check at acceptance compares the reviewed build, not the current files. A review recorded
right after a story's build therefore survives later stories editing the same files.

A run with no phase is not captured. `aof:manual` and `aof:teach` close theirs once the guide is printed,
before the operator writes any code, so a capture would hold an empty change and review clean.

`--since` over a recorded build is for the security lens only. Acceptance binds a code review to the
build's own recorded change, so a code review made from another commit would still be refused.

Found and left open: `--reviewed clean` records no change id, so when code review is required and the
build kept its change, acceptance does not count that hand review (`recordHandReview` and
`codeReviewOwed` in `packages/work/src/commands/item-status.mjs`).

Checks on 2026-12-23: this change adds no failure to `test/arch` or the affected suites. 34 of their cases
already failed on a clean copy of `ca698989`.

Checks on 2026-12-28: the suites box first asked for every `test/arch` control to pass. The operator agreed to
narrow it to what this change is responsible for. On the current code both focused suites pass (158 cases) and
28 `test/arch` cases fail, in 23 files. Those files were run on clean copies of the commit before this chore
(`ca698989`) and of the chore's own commit (`81bea051`): the same 26 cases fail on both, and the other two came
later. The backlog chore `architecture-controls-pass-again` holds all 28.
