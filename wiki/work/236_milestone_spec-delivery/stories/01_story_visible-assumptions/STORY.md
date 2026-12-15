---
type: story
number: 01
slug: visible-assumptions
title: "Make autonomous assumptions and corrections inspectable"
parent: 236
status: in-progress
owner: product-owner
created: 2026-12-14
updated: 2026-12-15
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
depends: []
reads: [wiki/work/236_milestone_spec-delivery/SPEC.md, wiki/work/236_milestone_spec-delivery/SECURITY.md, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-002-schedule-the-unit-that-owns-the-contract, packages/work/src/plan-store.mjs, packages/work/src/phase-brief.mjs, packages/work/src/declared-id.mjs, packages/work/src/doctor/index.mjs, packages/work-loop/src/decision-review/driver.mjs, test/arch/work/acd-decision-review.test.mjs, wiki/planning/spec-delivery.md, packages/acd/assets/templates/milestone/DECISIONS.md, packages/acd/assets/references/decision-review.md, packages/contracts/src/decision-record.mjs, packages/work/src/decision-review.mjs, packages/work/src/doctor/decisions.mjs, test/work/work-decisions.test.mjs, packages/work/test/doctor.test.mjs, packages/work/test/domain-services.test.mjs, packages/acd/assets/manifest.json, scripts/generate-bundle-manifest.mjs]
files: [packages/contracts/src/decision-record.mjs, packages/work/src/decision-review.mjs, packages/work/src/doctor/decisions.mjs, test/work/work-decisions.test.mjs, packages/work/test/doctor.test.mjs, packages/work/test/domain-services.test.mjs, .aof/templates/work/milestone/AOF.md, .aof/templates/work/milestone/ARCHITECTURE.md, .aof/templates/work/milestone/COMPLIANCE.md, .aof/templates/work/milestone/DECISIONS.md, .aof/templates/work/milestone/DESIGN.md, .aof/templates/work/milestone/RESEARCH.md, .aof/templates/work/milestone/SECURITY.md, .aof/templates/work/milestone/SPEC.md, .aof/templates/work/milestone/STATE.md, .aof/templates/work/milestone/UAT.md, .aof/templates/work/milestone/VERIFICATION.md, packages/acd/assets/templates/milestone/DECISIONS.md, packages/acd/assets/manifest.json, test/golden/baselines/work-init/default/project/.aof/templates/work/milestone/DECISIONS.md.golden]
---
# 236/01 · Make autonomous assumptions and corrections inspectable

## User story

As an operator returning to autonomous work, I want to see the assumption behind each material choice so that I can correct it before another session relies on it.

## Tasks

- [x] `tasks/00_autonomous-record.feature` — Expose material choices and unsettled questions.
- [x] `tasks/01_corrections.feature` — Preserve earlier choices and review only the current reasoning.

## Notes

Preserve decision stages and attributable evidence. Reuse existing supersession rules. Security review covers attribution, absence of evidence and review freshness.
