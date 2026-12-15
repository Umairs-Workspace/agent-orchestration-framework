---
type: story
number: 05
slug: recall-outcome-lessons
title: "Recall and promote lessons from the accepted outcome"
parent: 236
status: not-started
owner: product-owner
created: 2026-12-14
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-004]
depends: [00]
reads: [wiki/work/236_milestone_spec-delivery/SPEC.md, wiki/work/236_milestone_spec-delivery/SECURITY.md, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-001-resolve-delivery-at-creation, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-004-select-one-lesson-source-per-owner, packages/contracts/src/delivery.mjs, packages/work/src/records.mjs, packages/work/src/declared-id.mjs, packages/work/src/feedback-records.mjs, packages/work/src/artifacts.mjs, packages/knowledge/src/memory/local-retrieval.mjs, test/arch/work/acd-memory-vocabulary-one-home.test.mjs, wiki/planning/spec-delivery.md, wiki/planning/self-learning-harness.md]
files: [packages/work/src/memory-vocabulary.mjs, packages/work/src/memory-accounting.mjs, packages/work/src/doctor/index.mjs, packages/work/src/doctor/coherence.mjs, packages/work/src/doctor/lesson-meta.mjs, packages/work/src/doctor/memory-effectiveness.mjs, packages/work/src/commands/validate.mjs, packages/knowledge/src/memory/local-indexing.mjs, packages/knowledge/src/memory/recurrence.mjs, packages/work/test/memory-accounting.suite.mjs, packages/work/test/memory-vocabulary.suite.mjs, packages/work/test/memory-effectiveness.suite.mjs, packages/knowledge/test/memory-recurrence.suite.mjs, packages/knowledge/test/story-retrospectives-indexed.suite.mjs, test/run/outcome-index-any-item.test.mjs, test/run/outcome-parse-records.test.mjs, test/arch/memory/acd-lesson-source.test.mjs, test/arch/memory/index.mjs]
---
# 236/05 · Recall and promote lessons from the accepted outcome

## User story

As a later developer, I want to recall a mistake from a spec milestone and follow its evidence so that I can avoid repeating it even without the original chat.

## Tasks

- [ ] `tasks/00_outcome-source.feature` — Recall product facts and optional lessons independently.
- [ ] `tasks/01_lesson-identity.feature` — Retain attribution and promotions across formats.

## Notes

Use the existing lesson vocabulary and promotion accounting. Test the delivered boundary and mixed streams. A memory hit is evidence of retrieval only.
