---
type: story
number: 00
slug: prompt-v2-first-slice
title: "A project can opt into the version 2 prompts, and version 1 renders unchanged"
parent: 225
status: done
owner: product-owner
created: 2026-12-08
updated: 2026-12-08
schema: 1
aofVersion: 0.1.0
reads: [docs/prompt-version-2.md, packages/acd/assets/v2/agents/aof-helper-light.md, packages/acd/assets/v2/agents/aof-helper-standard.md, packages/acd/assets/v2/agents/aof-judge.md, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/commands/continue.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/v2/commands/review.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/v2/guides/behavioural-review.md, packages/acd/assets/v2/guides/build.md, packages/acd/assets/v2/guides/compliance.md, packages/acd/assets/v2/guides/continue-milestone.md, packages/acd/assets/v2/guides/contract.md, packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/v2/guides/design-conformance.md, packages/acd/assets/v2/guides/design.md, packages/acd/assets/v2/guides/finding-triage.md, packages/acd/assets/v2/guides/framing.md, packages/acd/assets/v2/guides/reporting-bar.md, packages/acd/assets/v2/guides/research.md, packages/acd/assets/v2/guides/security.md, packages/acd/assets/v2/guides/structural-review.md, packages/acd/src/contribution.mjs, packages/contracts/src/agent-mode.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/core/src/work/bundle.mjs, packages/core/test/agent-model-solo-inert.suite.mjs, packages/core/test/index.mjs, packages/core/test/prompt-version.suite.mjs, schemas/aof.schema.json, scripts/workspace-runtime-audit.json, test/arch/bundle/acd-bundle-membership.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/bundle-asks-unnumbered-findings.test.mjs, packages/acd/assets/commands/continue.md, packages/acd/assets/commands/review.md, packages/acd/assets/commands/verify.md, wiki/planning/work-prompts-v2/README.md]
files: [docs/prompt-version-2.md, packages/acd/assets/v2/agents/aof-helper-light.md, packages/acd/assets/v2/agents/aof-helper-standard.md, packages/acd/assets/v2/agents/aof-judge.md, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/commands/continue.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/v2/commands/review.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/v2/guides/behavioural-review.md, packages/acd/assets/v2/guides/build.md, packages/acd/assets/v2/guides/compliance.md, packages/acd/assets/v2/guides/continue-milestone.md, packages/acd/assets/v2/guides/contract.md, packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/v2/guides/design-conformance.md, packages/acd/assets/v2/guides/design.md, packages/acd/assets/v2/guides/finding-triage.md, packages/acd/assets/v2/guides/framing.md, packages/acd/assets/v2/guides/reporting-bar.md, packages/acd/assets/v2/guides/research.md, packages/acd/assets/v2/guides/security.md, packages/acd/assets/v2/guides/structural-review.md, packages/acd/src/contribution.mjs, packages/contracts/src/agent-mode.mjs, packages/core/src/application/bindings/config-inspect.mjs, packages/core/src/work/bundle.mjs, packages/core/test/agent-model-solo-inert.suite.mjs, packages/core/test/index.mjs, packages/core/test/prompt-version.suite.mjs, schemas/aof.schema.json, scripts/workspace-runtime-audit.json, test/arch/bundle/acd-bundle-membership.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/bundle-asks-unnumbered-findings.test.mjs]
---
# 00 · A project can opt into the version 2 prompts, and version 1 renders unchanged

## User story

As the operator, I want to set `"version": "2"` in a project's `.aof/aof.config.json` and get the
version 2 lifecycle commands, guides and tier helpers from one `aof work update`, and to switch back
the same way, so that I can try version 2 in a project of my choosing while every project that never
sets the key renders exactly what it rendered before.

## Tasks

- [x] [The version key selects the prompts, and version 1 is untouched](tasks/00_version-key-selects-the-prompts.feature)
- [x] [Version 2 renders its own set, and only that](tasks/01_version-2-renders-its-set.feature)
- [x] [The version 2 lifecycle texts carry what the role briefs held](tasks/02_version-2-lifecycle-texts.feature)

## Findings

Reviewed 2026-12-08 against the PR #31 commit (`d9e44161`), by `aof:assimilate-code`, in solo mode.

**Architect verdict: blocking finding.** The change otherwise fits how the codebase is built. The
version is read in one place (`promptVersionFromConfig`), the overlay is refused at load when it
cannot mean what it says, version 1 hands back the very descriptor it was given, and no version 1
file is edited.

1. **Blocker: the version 2 lifecycle texts were written before milestone 222 merged, and they lack
   its code review.** #30 (`395e4c78`, 222) changed version 1 `verify`, `continue` and `review`. #31
   is its direct child, but none of those changes reached the version 2 texts. In version 1 against
   version 2, mentions of code review read 14 against 0 in `verify`, 2 against 0 in `continue`, and
   1 against 0 in `review`.
   - `packages/acd/assets/v2/commands/verify.md:3` drops `[--skip-code-review <reason>]` from
     `argument-hint`. The body never names the `code-review-missing` refusal or how to pass the
     operator's skip through.
   - `packages/acd/assets/v2/commands/review.md` has no `<loop_owned>` region, and does not move to
     `in-review` with `--reviewed clean` or `--reviewed findings`.
   - `packages/acd/assets/v2/commands/continue.md` does not leave the story `in-progress` when
     `AOF_LOOP_CODE_REVIEW=1`.

   Failure: a version 2 project with `work.agents.codeReview` on has its loop launch `aof:review` as
   the independent reviewer. The version 2 text never writes the `$AOF_REVIEW_RESULT` report, so
   every review pass is incomplete. A typed `aof:verify` meets `code-review-missing` with no
   instruction for it. The change's own suite catches the first symptom. The case "version 2 removes
   nothing, and changes only the four lifecycle commands on Claude Code and OpenCode" is red, because
   the Codex skill `.agents/skills/aof-verify/SKILL.md` takes its argument line from the version 2
   `verify.md` and lost the flag. No project is opted in, so nothing live is affected. The fix is to
   carry 222's prose into the three version 2 texts, and is milestone 225's own scope (parity with
   version 1).
2. **Nit: hidden state in `config-inspect.mjs`.** The version being validated is passed to
   `acdRoleSet` through a closure variable (`validatedVersion`), set before `validateWork` and reset
   in a `finally`. It is correct today because `validateWork` is synchronous. An `await` added inside
   that block would let two validations read each other's version. Passing the version as an
   argument would remove the risk.

**Finding 1 fixed 2026-12-08 by `aof:continue 225/00` (solo).** 222's prose is carried into the
version 2 texts as version 1 words it, adapted only where version 2 starts no role agent (a build
helper in place of a developer). The texts are `verify.md` (the flag, `code-review-missing`,
`code-review-skip-scope`, the set-aside rule and the pass-through at the story move), `review.md`
(the objective's sentence, `<loop_owned>` and the `--reviewed` move) and `continue.md` (the
`AOF_LOOP_CODE_REVIEW=1` branch). Code review mentions now read 14, 2 and 6 in both versions. A new
case in `prompt-version.suite.mjs` holds the version 2 Claude Code and OpenCode texts to 222's
obligations. The version 1 pins read version 1 only, which is why nothing caught the gap. Task 01's
red case is green. Finding 2 stays a recorded Nit (RETROSPECTIVE R2).

Known and already routed, so not findings here: the practice fragments still target the briefs
(225/01), the helpers are outside the frozen set (225/03), and Codex has version 1 lifecycle text
(`codex-prompt-v2`).

**QA coverage verdict: GAPS.** Every acceptance criterion has a covering test. One is red:

- *Version 2 replaces only the four lifecycle commands on Claude Code and OpenCode, removes nothing,
  and leaves the role agents unchanged* (task 01). Its test,
  `packages/core/test/prompt-version.suite.mjs` (line 190), fails on the committed tree. Cause:
  finding 1.

Run: `aof test` over the eight suites PR #31 touched, with an isolated `AOF_GLOBAL_HOME`. The run is
recorded against tree `3ee536b`. Result: 19 of 20 `prompt-version` cases green, and every other suite
green. `node scripts/test-shard.mjs packages/core/test/prompt-version.suite.mjs` reproduces the one
failure. `aof test` classifies it as pre-existing, meaning it also fails on `HEAD`, because the
working tree adds only work records.

## Accept decision

**Accepted 2026-12-08 by `aof:verify 225/00`.** Every scenario in the three task features is
`@executable` and green on tree `087128a`: 213 cases over ten suites, 0 failures, with
`prompt-version` 21 of 21 and the `work-init` golden 27 of 27 (milestone `VERIFICATION.md`,
"225/00"). No `@manual` or `@uat` scenario, no UI surface. Finding 1 (Blocker) is fixed and its red
case is green. Finding 2 stays a recorded Nit (RETROSPECTIVE R2). `aof work validate 225/00` PASS.
`aof work doctor` reports no `control-unresolved`. No code review was owed: `work.agents.codeReview`
is not set, and no loop run built the change. Outcome in `OUTCOME.md`. Lessons R1 to R3 in
`RETROSPECTIVE.md`.

## Notes

- Assimilated from the last commit, `d9e44161`, with `--committed --under 225`. The code was left as
  delivered.
- `docs/prompt-version-2.md` is in `files:` because the commit wrote it. In the working tree it has
  since moved to `wiki/planning/work-prompts-v2/prompt-version-2.md`.
