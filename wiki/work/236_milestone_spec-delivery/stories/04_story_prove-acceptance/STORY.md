---
type: story
number: 04
slug: prove-acceptance
title: "Accept each promised result only with current evidence"
parent: 236
status: not-started
owner: product-owner
created: 2026-12-14
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-002, ADR-003]
depends: [03]
reads: [wiki/work/236_milestone_spec-delivery/SPEC.md, wiki/work/236_milestone_spec-delivery/SECURITY.md, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-001-resolve-delivery-at-creation, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-002-schedule-the-unit-that-owns-the-contract, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-003-verify-the-pre-acceptance-revision, packages/contracts/src/delivery.mjs, packages/contracts/src/work-plan.mjs, packages/work/src/plan-store.mjs, packages/work/src/decision-review.mjs, packages/work/src/commands/assess.mjs, packages/work/src/review-capture.mjs, packages/work/src/uat-signoff.mjs, packages/work/src/regression-record.mjs, packages/work/src/lifecycle.mjs, packages/work/src/feedback-records.mjs, packages/work/src/store/work-item-store.mjs, test/arch/work/acd-accept-runs-the-plan-gate.test.mjs, test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs, wiki/planning/spec-delivery.md]
files: [packages/work/src/commands/item-status.mjs, packages/work/src/plan-gate.mjs, packages/work/src/testing/record.mjs, packages/work/src/records.mjs, packages/work/src/item-transitions.mjs, packages/work/src/commands/run-complete.mjs, packages/work/src/commands/questions.mjs, packages/work/src/commands/regression-gate.mjs, packages/work/src/acceptor/spec-evidence.mjs, packages/work/src/acceptor/spec-close.mjs, packages/work/src/audit/controls.mjs, packages/core/src/application/bindings/commands/item-status.mjs, packages/work/test/status-gate.test.mjs, packages/work/test/records.test.mjs, packages/work/test/transitions.test.mjs, test/work/plan/accept-plan-gate.test.mjs, test/arch/work/acd-spec-acceptance.test.mjs, test/arch/work/index.mjs]
---
# 236/04 · Accept each promised result only with current evidence

## User story

As the person accepting an export, I want a checkable result for every promise so that a plausible summary cannot conceal a missed case.

## Tasks

- [ ] `tasks/00_evidence.feature` — Require the specified verifier and generate the sign-off.
- [ ] `tasks/01_current-revision.feature` — Refuse stale results and recover a partial close.

## Notes

Security review covers the accepting owner, revision and source of each verdict. Distinguish an agent observation from an actual operator response. Preserve existing milestone audit, regression and project checks.
