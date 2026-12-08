---
type: story
number: 03
slug: helpers-under-the-frozen-set
title: "The frozen set protects the version 2 helpers' tool grants"
parent: 225
status: done
adrs: [ADR-002]
owner: product-owner
created: 2026-12-08
updated: 2026-12-08
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/225_milestone_prompt-v2-parity/ARCHITECTURE.md#adr-002-the-helpers-tool-scopes-come-from-a-version-2-frozen-set-overlay, wiki/work/225_milestone_prompt-v2-parity/ARCHITECTURE.md#fitness-functions, packages/core/src/frozen-set.mjs, packages/core/src/work/bundle.mjs, packages/acd/src/contribution.mjs, packages/acd/assets/frozen-set.jsonc, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/agents/aof-helper-light.md, packages/acd/assets/v2/agents/aof-helper-standard.md, packages/acd/assets/v2/agents/aof-judge.md, packages/core/src/methodology.mjs, packages/core/src/adapters.mjs, packages/core/test/frozen-set-compiled.suite.mjs, packages/core/test/prompt-version.suite.mjs, test/arch/bundle/acd-frozen-set-compiled.test.mjs, test/arch/bundle/acd-bundle-membership.test.mjs, test/golden/work-init.test.mjs, wiki/work/TESTING.md]
files: [packages/core/src/frozen-set.mjs, packages/core/src/work/bundle.mjs, packages/acd/src/contribution.mjs, packages/acd/assets/v2/frozen-set.jsonc, packages/core/test/frozen-set-compiled.suite.mjs, test/arch/bundle/acd-frozen-set-compiled.test.mjs, test/arch/bundle/index.mjs, test/arch/bundle/acd-bundle-membership.test.mjs, wiki/work/225_milestone_prompt-v2-parity/ARCHITECTURE.md, wiki/work/225_milestone_prompt-v2-parity/VERIFICATION.md]
---
# 03 · The frozen set protects the version 2 helpers' tool grants

## User story

As the operator of a version 2 project, I want the build helpers' and the judge's tool grants held
by the frozen set, as the role agents' are, so that a hand edit cannot give the judge a way to change
the code it reviews, and a version 1 project's protections are exactly what they were.

## Tasks

- [x] [00 · At version 2 the frozen set scopes the helpers, and version 1 reads what it always read](tasks/00_the-overlay-scopes-the-helpers.feature)
- [x] [01 · A version 2 frozen-set overlay that cannot mean what it says is refused by name](tasks/01_an-overlay-that-cannot-mean-what-it-says-is-refused.feature)

## Notes

- Contract 2026-12-08 (`aof:refine 225/03-04`): the example map is not applicable, since ADR-002
  settles every rule. Technical defaults taken here:
  - Every overlay refusal carries one code, `frozen-set-overlay-invalid`, and names the overlay
    file. The one exception is an agent the version 2 bundle does not install, which keeps the
    compile's existing `frozen-set-compile-refused`, because that check already exists and runs
    where the resources are known.
  - ADR-002 §3 refuses "an agent the base member already scopes". The contract reads it as any base
    member, not only the one the entry names. ADR-002's invariant (exactly one member per agent)
    needs that, and the compile would otherwise catch the cross-member case under a different code.
  - An overlay entry carries only `id` and its agent grants. Any other key is refused by name, which
    is how "declares no new member" is enforced.
- FF-22502 lands in this story (`files:`), with its red probes in the milestone's `VERIFICATION.md`
  and its `pending` token cleared in `ARCHITECTURE.md`.
- `acd-bundle-membership` was in `reads:` only. It must learn the overlay file as bundle machinery,
  or it fails on an undeclared file, so it is now in `files:`.

- ADR-002 decides the mechanism: an overlay file under `v2/`, merged at compile time only at version 2,
  with `bundledFrozenSet()` and `readFrozenSet()` left returning the base declaration.
- The shipped `packages/acd/assets/frozen-set.jsonc` is read and not written.
- Writes `packages/core/src/work/bundle.mjs`, which 225/01 also writes, so the two are built one after
  the other.

## Accept decision

**Accepted 2026-12-08 by `aof:verify 225`.** Every `@executable` scenario is green in `frozen-set-compiled`, and FF-22502 is green with both red probes recorded. FF-22502's control was folded into `test/arch/bundle/acd-frozen-set-compiled.test.mjs` at verify, since FF-12405 leg 10 holds `test/arch/bundle` at 23 controls (F-03), and `files:` names it there. Its loader change turned 01's fixture red (F-01, fixed) and its PLAN.md restated a declared path (F-04, fixed). Outcome in `OUTCOME.md`, lessons R1 and R2 in `RETROSPECTIVE.md`. `aof work validate 225` PASS, `aof:validate 225` PASS; `aof work doctor 225` reports no `control-unresolved`. No code review was owed: `work.agents.codeReview` is not set, and no loop run built the change with code review on.
