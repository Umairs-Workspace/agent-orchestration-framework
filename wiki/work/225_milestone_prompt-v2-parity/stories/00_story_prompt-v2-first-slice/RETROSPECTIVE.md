---
doc: retrospective
promotionFrom: 3
---
# 225/00 · A project can opt into the version 2 prompts, and version 1 renders unchanged — retrospective

## R1 · A second copy of a command, written on a branch, missed the change that merged under it

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** architect · **Raised by:** architect (assimilation review) · **Promoted to:** none

**What happened:** The version 2 `verify`, `continue` and `review` were written from the version 1
texts as they stood before #30 (milestone 222) merged. #30 added the code review at acceptance, the
`--reviewed` flag and the loop-owned reviewer region to version 1. #31 landed directly on top of it,
and its version 2 texts carry none of that. The suite's one parity check over `continue` compares a
hand-picked list of regions and verbs, so it stayed green. The only symptom was a red case on the
Codex skill's argument line, which the PR's reported 211/211 run did not show on the merged tree.

**Why:** A version 2 text is a fork of a version 1 text, and nothing compares the two forks after
both have moved. A needle list pins what was there when the list was written, not what version 1
gains later.

**Lesson:** While two generations of a command exist, a change to the version 1 text must be judged
against its version 2 twin in the same change. The parity check should derive from version 1 itself,
for example by requiring that every flag in version 1's `argument-hint` and every `aof work status …`
flag version 1 names also appears in version 2, or else is listed as a deliberate drop. A
hand-maintained needle list does not do this. Re-run a branch's suites on the merged tree before
reporting them.

**Refs:** STORY.md `## Findings` 1; `packages/core/test/prompt-version.suite.mjs` (the "gates, bounds
and regions" case and the red "changes only the four lifecycle commands" case).

## R2 · Version state passed through a closure variable

**Kind:** near-miss · **Area:** architecture · **Stage:** build · **Owner:** architect · **Raised by:** architect (assimilation review) · **Promoted to:** none

**What happened:** `config-inspect.mjs` hands the version under validation to `acdRoleSet` through
`validatedVersion`, set before `validateWork` and reset in a `finally`, because the walkers receive
`work` alone.

**Why:** Threading a new argument through the walkers looked wider than the change.

**Lesson:** Pass the version as an argument, not through shared mutable state. A synchronous block
can later gain an `await`, and two validations then read each other's version.

**Refs:** STORY.md `## Findings` 2.

## R3 · The read set was the commit's file list, and missed the pins of the prose it had to match

**Kind:** near-miss · **Area:** contract · **Stage:** refine · **Owner:** product-owner · **Raised by:** developer (`aof:continue 225/00`) · **Promoted to:** none

**What happened:** The story's `reads:` is the file list of `d9e44161`, as assimilation set it. The
fix for finding 1 carried 222's prose into the version 2 texts. Checking it needed the tests that
pin that prose in version 1, which `reads:` does not name: `test/loop/autonomous-shell-out-prompt.test.mjs`,
`test/work/story-context-contract.test.mjs`, the 222/01 case in
`packages/core/test/bundle-runtime-variants.suite.mjs`, and `wiki/work/TESTING.md`. The build
found them by searching.

**Why:** An assimilated story's read set records what the commit touched, not what a later change
to it must agree with. Parity with another item's prose depends on files the commit never opened.

**Lesson:** When a story owes parity with prose another item owns, its `reads:` names the tests that
pin that prose, beside the files the commit touched. Add them when the parity finding is routed,
before the fix is built.

**Refs:** STATE.md `## Feedback (for retro)` (2026-12-08, "read set incomplete"); STORY.md
`## Findings` 1; R1.
