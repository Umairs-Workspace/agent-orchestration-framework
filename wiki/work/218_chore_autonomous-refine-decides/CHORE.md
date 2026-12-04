---
type: chore
number: 218
slug: autonomous-refine-decides
title: "Autonomous refine decides from evidence instead of asking"
status: done
owner: developer
created: 2026-12-04
updated: 2026-12-04
depends: []
schema: 1
aofVersion: 0.1.0
---
# 218 · Autonomous refine decides from evidence instead of asking

## Intent

An autonomous loop driving refine under Codex kept asking the operator business questions. Codex's
skill opened with "Business-rule questions require actual answers, never autonomous defaults", and
the `--autonomous` override sat at the bottom of the discovery beat, after every asking
instruction. The refine prose now states the autonomous decision procedure first and scopes the
asking rules to non-autonomous runs, in all runtimes, so Claude, Codex and OpenCode read one rule.

## Definition of Done

- [x] Codex's refine entry rules say business/policy questions need answers only without
      `--autonomous`, and that elapsed time never supplies one
- [x] The discovery beat (discovery and operator-aware, every runtime) opens with the
      `--autonomous` decision procedure, and the unconditional "asked of a person, never defaulted"
      lines are scoped to runs without the flag
- [x] A decision candidate written to STORY.md Notes at breakdown answers no question, for the
      product owner and for refine's strike step, so it still reaches DECISIONS.md as `decided D<n>`
- [x] The operator-aware architect still closes a `domain` question by sourced finding, operator
      answer or (with the flag) a recorded decision, never by an ADR
- [x] A value the build can take as configuration does not block a story's Contract
- [x] Manifest, this repo's rendered runtime files and the work-init/work-update goldens are
      regenerated
- [x] The focused suites pass: refine-autonomous-prose, refine-discovery-beat, operator-aware-beat,
      the work-init/work-update goldens and the bundle/arch suites `aof test --suggest` names
- [x] `aof work validate` is green (no regression)

## Notes

Only Codex hit the problem: the `fragment:entry.rules` contradiction exists only in the
`refine.codex.md` fragments. The Claude prose changed too, because its fragments are kept as
identical copies of Codex's and `test/bundle/refine-autonomous-prose.test.mjs` asserts the same
terms across `.claude`, `.agents` and `.opencode`.
