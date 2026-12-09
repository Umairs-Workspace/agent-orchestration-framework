---
type: story
number: 00
slug: native-lifecycle-skills
title: "The four Codex lifecycle skills run the version 2 workflow"
parent: 227
status: done
owner: product-owner
created: 2026-12-08
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-002]
reads: [wiki/work/225_milestone_prompt-v2-parity/stories/01_story_practice-prose-reaches-v2/tasks/01_role-prose-reaches-the-v2-session.feature, packages/specification-by-example/assets/fragments/discovery/v2.md, packages/specification-by-example/assets/fragments/operator-aware/v2.md, packages/design-system/assets/fragments/design-system/v2.md, wiki/work/225_milestone_prompt-v2-parity/stories/00_story_prompt-v2-first-slice/tasks/01_version-2-renders-its-set.feature, test/arch/bundle/index.mjs, wiki/work/227_milestone_codex-prompt-v2/ARCHITECTURE.md#adr-001-select-four-native-skills-through-the-version-2-overlay, wiki/work/227_milestone_codex-prompt-v2/ARCHITECTURE.md#adr-002-keep-interactive-and-independent-reviews-distinguishable, wiki/work/227_milestone_codex-prompt-v2/RESEARCH.md, packages/acd/assets/bundle.json, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/references/workflow-contract.md, packages/acd/assets/v2/commands/continue.md, packages/acd/assets/v2/commands/refine.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/v2/commands/review.md, packages/core/src/work/bundle.mjs, packages/core/src/work/bundle-runtime.mjs, packages/core/src/work/bundle-compose.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, test/golden/work-init.test.mjs, test/golden/work-update.test.mjs, test/arch/bundle/acd-bundle-manifest-hashes.test.mjs, packages/core/src/codex-settings.mjs, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/v2/guides/design-conformance.md, packages/specification-by-example/assets/bundle.json, packages/design-system/assets/bundle.json, packages/core/test/prompt-version.suite.mjs, packages/core/test/practice-render-lane.suite.mjs, wiki/planning/work-prompts-v2/prompt-version-2.md, packages/acd/assets/v2/guides/behavioural-review.md, packages/acd/assets/v2/guides/build.md, packages/acd/assets/v2/guides/compliance.md, packages/acd/assets/v2/guides/continue-milestone.md, packages/acd/assets/v2/guides/contract.md, packages/acd/assets/v2/guides/design.md, packages/acd/assets/v2/guides/finding-triage.md, packages/acd/assets/v2/guides/framing.md, packages/acd/assets/v2/guides/reporting-bar.md, packages/acd/assets/v2/guides/research.md, packages/acd/assets/v2/guides/security.md, packages/acd/assets/v2/guides/structural-review.md, packages/specification-by-example/assets/fragments/discovery/aof-architect.codex.md, packages/specification-by-example/assets/fragments/discovery/aof-product-owner.codex.md, packages/specification-by-example/assets/fragments/discovery/aof-qa.codex.md, packages/specification-by-example/assets/fragments/discovery/refine.codex.md, packages/specification-by-example/assets/fragments/operator-aware/aof-architect.codex.md, packages/specification-by-example/assets/fragments/operator-aware/aof-product-owner.codex.md, packages/specification-by-example/assets/fragments/operator-aware/aof-researcher.codex.md, packages/specification-by-example/assets/fragments/operator-aware/refine.codex.md, packages/design-system/assets/fragments/design-system/refine.codex.md]
files: [test/arch/bundle/acd-codex-v2-lifecycle.test.mjs, test/arch/bundle/index.mjs, packages/acd/assets/v2/bundle.json, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/v2/references/workflow-contract-v2.md, packages/acd/assets/v2/guides/delegation.md, packages/acd/assets/v2/guides/design-conformance.md, packages/specification-by-example/assets/bundle.json, packages/specification-by-example/assets/fragments/discovery/v2.codex.md, packages/specification-by-example/assets/fragments/operator-aware/v2.codex.md, packages/design-system/assets/bundle.json, packages/design-system/assets/fragments/design-system/v2.codex.md, packages/core/test/prompt-version.suite.mjs, packages/core/test/practice-render-lane.suite.mjs, wiki/planning/work-prompts-v2/prompt-version-2.md, packages/core/test/bundle-compose.suite.mjs, packages/specification-by-example/test/discovery-fragments.suite.mjs, test/arch/practices/acd-fragment-lands-on-every-runtime.test.mjs, packages/core/src/work/bundle-compose.mjs, test/arch/practices/acd-runtime-scoped-prose.test.mjs, packages/design-system/test/practice.suite.mjs]
---
# 00 · The four Codex lifecycle skills run the version 2 workflow

## User story

As an operator switching a Codex project to version 2, I want refine, continue, review and verify to load the right guides and apply my enabled practices, so I can use the same workflow from framing to acceptance and tell who reviewed my work.

## Tasks

- [x] [00 · Switch the installed lifecycle](tasks/00_switch-the-installed-lifecycle.feature)
- [x] [01 · Refine from the native skill](tasks/01_refine-from-the-native-skill.feature)
- [x] [02 · Continue within the selected mode](tasks/02_continue-within-the-selected-mode.feature)
- [x] [03 · Review with the right owner](tasks/03_review-with-the-right-owner.feature)
- [x] [04 · Verify the evidence and sign-off](tasks/04_verify-the-evidence-and-sign-off.feature)
- [x] [05 · Render the enabled practices](tasks/05_render-the-enabled-practices.feature)

## Notes

Exercise real Codex installs and updates in both directions. Follow the entry, attached procedure, shared contract and guide paths. Cover strict solo, the unset v2 mode, shell-owned runs and gates, optional practices on/off and the approved interactive self-review label. The review and design paths must work with the judge absent. Retain role agents used by other commands and the v1 golden baselines. This story owns FF-22701 and FF-22702 and the capability table in the operator guide.

## Accept decision

Accepted on 2026-12-09. The installed round trip, all six tasks and both architecture controls passed. See the milestone verification record.
