---
type: story
number: 01
slug: a-decision-is-recorded-with-its-evidence
title: "A decision is recorded with its evidence — an item's `DECISIONS.md` holds every question settled for the operator, and the doctor refuses one that names nothing it rests on"
parent: 213
depends: []
status: done
owner: product-owner
created: 2026-11-29
updated: 2026-11-29
adrs: [ADR-002]
reads:
  - wiki/work/213_milestone_autonomous-mode/SPEC.md
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-002
  - wiki/work/193_milestone_operator-aware-discovery/ARCHITECTURE.md#ADR-001
  - packages/specification-by-example/src/map.mjs
  - packages/contracts/src/operator-profile.mjs
  - packages/work/src/doctor/depends.mjs
  - packages/work/src/doctor/lesson-meta.mjs
  - packages/acd/assets/templates/milestone/RESEARCH.md
  - packages/work/test/work-doctor.suite.mjs
  - packages/work/test/support/doctor-services.mjs
  - test/bundle/artifact-sync-manifest.test.mjs
  - test/support/artifact-sync-fixture.mjs
  - test/examples/doctor-examples-lane.test.mjs
  - test/golden/golden-harness.test.mjs
files:
  - .aof/templates/work/milestone/AOF.md
  - .aof/templates/work/milestone/ARCHITECTURE.md
  - .aof/templates/work/milestone/COMPLIANCE.md
  - .aof/templates/work/milestone/DESIGN.md
  - .aof/templates/work/milestone/RESEARCH.md
  - .aof/templates/work/milestone/SECURITY.md
  - .aof/templates/work/milestone/SPEC.md
  - .aof/templates/work/milestone/STATE.md
  - .aof/templates/work/milestone/UAT.md
  - .aof/templates/work/milestone/VERIFICATION.md
  - .codex/aof/workflows/workflow-contract.md
  - packages/contracts/src/decision-record.mjs
  - packages/contracts/package.json
  - packages/work/src/doctor/decisions.mjs
  - packages/work/src/doctor/index.mjs
  - packages/work/src/artifacts.mjs
  - packages/acd/assets/templates/milestone/DECISIONS.md
  - packages/acd/assets/manifest.json
  - packages/work/test/doctor.test.mjs
  - test/work/work-decisions.test.mjs
  - test/work/index.mjs
  - test/golden/baselines/work-init/
  - test/golden/baselines/project-init/
  - .aof/templates/work/milestone/DECISIONS.md
  - .aof/aof.lock.json
  - test/bundle/artifact-sync-manifest.test.mjs
  - test/bundle/yarn-installation.test.mjs
  - test/arch/testing/acd-source-directory-budget.test.mjs
  - test/arch/command/acd-cli-entry-executes.test.mjs
  - test/golden/baselines/work-update/
schema: 1
aofVersion: 0.1.0
---
# 213/01 · A decision is recorded with its evidence

## User story

As **an operator who left an autonomous run to decide for me**,
I want **every question it settled written down in one place per item, each with the option it
took, what that rests on, why, and when it was taken**,
so that **I can audit afterwards exactly what was decided on my behalf, and nothing it merely
preferred can pass for a decision with grounds**.

What lands (ADR-002): the register's pure reader in contracts, its template and its place among
the milestone artifacts, and a work doctor lane that names an incomplete or duplicated entry. No
command prose: refine, continue and verify start writing entries in 03 and 05.

## Tasks

- [x] 00 [a decision is written down with what it rests on](tasks/00_a-decision-is-written-down-with-what-it-rests-on.feature)
- [x] 01 [the doctor judges the register, and no register is normal](tasks/01_the-doctor-judges-the-register.feature)
- [x] 02 [the register ships as a template and a milestone artifact](tasks/02_the-register-ships-as-a-template.feature)

## Notes

- An item with no `DECISIONS.md` is the normal state and is reported nothing.
- The map's `decided D<n>` is 02's; this story ships the reader 02 resolves against.

### Build and review · 2026-11-29

All three tasks passed. The doctor fixtures cover a shared milestone register and a standalone story. The installed template passed the reader and all 74 selected golden checks passed. The 13-case fix run includes the register on the artifact wire. Validate returned no findings and doctor returned zero errors with four advisories. Solo structural, behavioural and craft review found no blockers.

## Accept decision

**Accepted on 2026-11-29.** The decision reader, doctor fixtures and artifact synchronization checks exercised missing evidence, duplicate IDs and a complete register. Recorded acceptance runs `20261129T233600550Z-7093d0c204f7-33661`, `20261129T233643426Z-7093d0c204f7-43958`. Scoped validation returned no findings. Doctor reported zero errors and all declared controls resolved.
