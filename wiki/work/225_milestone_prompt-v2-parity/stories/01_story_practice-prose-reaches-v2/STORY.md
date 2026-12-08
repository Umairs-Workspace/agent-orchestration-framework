---
type: story
number: 01
slug: practice-prose-reaches-v2
title: "A practice's role prose reaches a version 2 session"
parent: 225
status: done
adrs: [ADR-001]
owner: product-owner
created: 2026-12-08
updated: 2026-12-08
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/225_milestone_prompt-v2-parity/ARCHITECTURE.md#adr-001-practice-prose-reaches-a-version-2-session-through-version-scoped-fragments-in-command-slots, wiki/planning/work-prompts-v2/README.md, wiki/work/TESTING.md, packages/core/src/work/bundle.mjs, packages/core/src/work/bundle-compose.mjs, packages/core/src/work/update.mjs, packages/core/src/application/bindings/work/doctor-practices.mjs, packages/core/src/work/headroom.mjs, packages/contracts/src/agent-mode.mjs, packages/acd/assets/v2/bundle.json, packages/acd/assets/commands/refine.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/v2/guides/contract.md, packages/acd/assets/v2/guides/design.md, packages/acd/assets/v2/guides/research.md, packages/specification-by-example/assets/bundle.json, packages/specification-by-example/assets/fragments/discovery/refine.md, packages/specification-by-example/assets/fragments/discovery/aof-product-owner.md, packages/specification-by-example/assets/fragments/discovery/aof-architect.md, packages/specification-by-example/assets/fragments/discovery/aof-qa.md, packages/specification-by-example/assets/fragments/operator-aware/refine.md, packages/specification-by-example/assets/fragments/operator-aware/aof-product-owner.md, packages/specification-by-example/assets/fragments/operator-aware/aof-architect.md, packages/specification-by-example/assets/fragments/operator-aware/aof-researcher.md, packages/design-system/assets/bundle.json, packages/design-system/assets/fragments/design-system/refine.md, packages/design-system/assets/fragments/design-system/aof-designer.md, packages/work/src/audit/prompt-layer.mjs, packages/core/src/application/bindings/work-audit/prompt-layer.mjs, packages/core/test/bundle-compose.suite.mjs, packages/core/test/practice-render-lane.suite.mjs, packages/core/test/prompt-version.suite.mjs, test/arch/practices/index.mjs, test/arch/practices/acd-off-renders-no-practice-prose.test.mjs, test/arch/practices/acd-runtime-scoped-prose.test.mjs, test/arch/practices/acd-fragment-lands-on-every-runtime.test.mjs, test/arch/practices/acd-slot-leaves-nothing-behind.test.mjs, test/arch/practices/acd-design-system-practice.test.mjs, test/golden/work-init.test.mjs]
files: [packages/core/src/work/bundle.mjs, packages/core/src/work/bundle-compose.mjs, packages/core/src/application/bindings/work/doctor-practices.mjs, packages/acd/assets/v2/commands/refine.md, packages/specification-by-example/assets/bundle.json, packages/specification-by-example/assets/fragments/discovery/v2.md, packages/specification-by-example/assets/fragments/operator-aware/v2.md, packages/design-system/assets/bundle.json, packages/design-system/assets/fragments/design-system/v2.md, packages/core/test/bundle-compose.suite.mjs, packages/core/test/practice-render-lane.suite.mjs, test/arch/practices/acd-version-scoped-prose.test.mjs, test/arch/practices/index.mjs, test/arch/practices/acd-runtime-scoped-prose.test.mjs, test/arch/practices/acd-fragment-lands-on-every-runtime.test.mjs, test/arch/practices/acd-slot-leaves-nothing-behind.test.mjs, wiki/planning/work-prompts-v2/prompt-version-2.md, packages/specification-by-example/test/discovery-fragments.suite.mjs, packages/design-system/test/practice.suite.mjs, packages/acd/assets/manifest.json, .codex/aof/workflows/workflow-contract.md]
---
# 01 · A practice's role prose reaches a version 2 session

## User story

As an operator who turns on specification-by-example or the design-system practice in a version 2
project, I want the prose those practices add for the product owner, architect, QA, researcher and
designer to reach the session that now does that work, so that opting into version 2 does not
quietly switch off what the practice was turned on for.

## Tasks

- [x] [00 · A fragment names the prompt versions it is for](tasks/00_a-fragment-names-its-prompt-versions.feature)
- [x] [01 · A practice's role prose reaches a version 2 session](tasks/01_role-prose-reaches-the-v2-session.feature)
- [x] [02 · The doctor reports a practice whose role prose reaches no version 2 session](tasks/02_doctor-reports-brief-only-prose.feature)

## Notes

- ADR-001 decides the mechanism: a `promptVersions` field on a fragment, version 2 twins in version 2
  command slots, and a `practice-brief-only` warning in the doctor's practice lane.
- One version 2 body file per practice folder, sectioned (`section`) where two twins share a slot,
  as `fragments/design-system/refine.md` already is.
- **Where each twin goes (Contract, 2026-12-08).** Every twin lands in the version 2 `refine`, in a
  slot the version 1 refine also carries: the product owner, architect and researcher twins in
  `contract.discovery`, QA's in `contract.formulation`, the designer's in `decide.designer`. No new
  slot is needed, so `v2/commands/verify.md` is no longer in `files:`. `v2/commands/refine.md` stays
  in `files:` only in case the build finds a twin reads wrongly beside the discovery beat.
- **Amendment at Contract, raised here:** a twin names the runtimes its brief reaches, within
  `claude` and `opencode`. The designer's design-system brief is for Claude alone (198), so its twin
  is `["claude"]`, and a twin never widens the runtimes `practiceRuntimes` reports for a practice.
  ADR-001 §3 records it.
- **Measured at Contract:** an exact-sentence check of the seven briefs against the version 2
  refine, verify and guides (every practice on) found almost none of their sentences already held:
  1 of 5 for the discovery architect brief, 0 for each of the others. Much of their *meaning* is in
  the discovery beat the version 1 refine fragments already put into the version 2 refine, so the
  twins carry only what that beat lacks, rewritten for the session rather than for a role.
- **`practice-brief-only`, the technical default (ADR-001 §5).** No field pairs a brief with its
  twin, so the warning is per practice and per runtime. At version 2, a practice that is on is
  reported for a project runtime within Claude Code and OpenCode when one of its brief fragments is
  selected there and it declares no version-2-only fragment for that runtime. A package that twins
  one brief and not another is not caught. That limit is accepted, and the bundled practices are held
  to every twin by task 01's scenarios.
- Example map: not applicable (`EXAMPLES.md`). Every rule here is a render mechanic ADR-001
  settles.
- Out of scope: the Codex bodies (`codex-prompt-v2`), and any change to a version 1 fragment or
  brief.
- Writes `packages/core/src/work/bundle.mjs`, which 225/03 also writes, so the two are built one
  after the other.

## Accept decision

**Accepted 2026-12-08 by `aof:verify 225`.** Every `@executable` scenario of the three task features is green: six of task 00's cases were red in the milestone's combined run (F-01, a fixture that met 03's frozen-set overlay) and are green after the fixture fix (record `20261208T220102379Z-7cda4c833098-35998`). FF-22501 is green, with its red probe recorded. No `@manual` or `@uat` scenario. The flagged task 01 scenario stays as written; its intent is what the case holds (RETROSPECTIVE R1). Its control took `test/arch/practices` past its size exemption, which now has a budget row (F-03). Outcome in `OUTCOME.md`, lessons R1 and R2 in `RETROSPECTIVE.md`. `aof work validate 225` PASS, `aof:validate 225` PASS; `aof work doctor 225` reports no `control-unresolved`. No code review was owed: `work.agents.codeReview` is not set, and no loop run built the change with code review on.
