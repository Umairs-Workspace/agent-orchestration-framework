---
type: story
number: 02
slug: identify-the-current-decisions
title: "A milestone and its stories share one review of the current decisions"
parent: 230
status: in-progress
owner: product-owner
created: 2026-12-12
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
adrs: [ADR-003]
depends: []
reads: [wiki/work/230_milestone_codex-v2-and-independent-reviews/SPEC.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/RESEARCH.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/SECURITY.md, wiki/work/230_milestone_codex-v2-and-independent-reviews/ARCHITECTURE.md#adr-003-identify-the-decisions-by-owner-and-content, packages/work/src/declared-id.mjs, packages/work/src/phase-brief.mjs, packages/work/src/artifacts.mjs, packages/specification-by-example/src/doctor-lane.mjs, packages/specification-by-example/src/story-probe.mjs, packages/acd/assets/templates/milestone/DECISIONS.md, packages/work/src/doctor/index.mjs, packages/contracts/src/decision-record.mjs, packages/work/src/decision-review.mjs, packages/work/package.json, packages/work/src/doctor/decisions.mjs, test/work/work-decisions.test.mjs, test/arch/examples/acd-decision-id-parity.test.mjs, test/arch/work/acd-decision-review.test.mjs, test/arch/work/index.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/yarn-installation.test.mjs, packages/contracts/src/legacy-run-values.mjs, test/examples/doctor-examples-lane.test.mjs]
files: [packages/contracts/src/decision-record.mjs, packages/work/src/decision-review.mjs, packages/work/package.json, packages/work/src/doctor/decisions.mjs, test/work/work-decisions.test.mjs, test/arch/examples/acd-decision-id-parity.test.mjs, test/arch/work/acd-decision-review.test.mjs, test/arch/work/index.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/yarn-installation.test.mjs]
---
# 02 · A milestone and its stories share one review of the current decisions

## User story

As a maintainer refining several stories in one milestone,
I want AOF to recognise which choices changed and which review covers them,
so that an amended decision gets a fresh look without every status update making my stories wait
again.

## Tasks

- [x] `tasks/00_resolve-the-review-owner.feature` — Identify the evidence shared by a milestone and its children.
- [x] `tasks/01_classify-decisions.feature` — Include refinement choices and distinguish operational entries.
- [x] `tasks/02_compare-revisions.feature` — Explain stale, missing and invalid decision evidence.
- [ ] `tasks/03_preserve-prose-between-diagrams.feature` — Preserve text between diagrams.
- [ ] `tasks/04_check-the-replacement.feature` — Match the replacement as well as its target.
- [ ] `tasks/05_recognise-formatted-targets.feature` — Recognise formatted replacement targets.
- [ ] `tasks/06_reject-misheaded-decisions.feature` — Reject a malformed decision heading.
- [ ] `tasks/07_reject-missing-adr-blocks.feature` — Reject an unaddressable ADR.
- [ ] `tasks/08_reject-repeated-fields.feature` — Reject conflicting register fields.

## Notes

Own the pure revision reader, membership comparison and evidence eligibility. Include legacy
registers, a late refinement choice, stage changes, duplicate IDs, deletions and a standalone
story. Test with the actual document grammar. The runtime writer and the shipped instructions use
the resulting interface.
