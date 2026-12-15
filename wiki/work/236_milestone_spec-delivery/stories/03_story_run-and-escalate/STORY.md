---
type: story
number: 03
slug: run-and-escalate
title: "Build directly and preserve obligations through escalation"
parent: 236
status: in-review
owner: product-owner
created: 2026-12-14
updated: 2026-12-15
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-002]
depends: [00, 01]
reads: [wiki/work/236_milestone_spec-delivery/SPEC.md, wiki/work/236_milestone_spec-delivery/SECURITY.md, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-001-resolve-delivery-at-creation, wiki/work/236_milestone_spec-delivery/ARCHITECTURE.md#adr-002-schedule-the-unit-that-owns-the-contract, packages/contracts/src/delivery.mjs, packages/work/src/decision-review.mjs, packages/work/src/dependencies.mjs, packages/work/src/records.mjs, packages/work/src/store/work-item-store.mjs, packages/work/src/commands/promote.mjs, packages/work-loop/src/commands/runtime-invocation.mjs, packages/work-loop/src/commands/drive.mjs, test/arch/work/acd-plan-written-only-by-assess.test.mjs, wiki/planning/spec-delivery.md, packages/contracts/src/work-plan.mjs, packages/work/src/readiness.mjs, packages/work/src/commands/next.mjs, packages/work/src/commands/assess.mjs, packages/work/src/plan-store.mjs, packages/work/src/range-assess.mjs, packages/work/src/doctor/loop-ready.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/start.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/work-loop/src/dispatch.mjs, packages/work-loop/src/wave.mjs, packages/work-graph/src/checks.mjs, packages/work/test/readiness.test.mjs, test/work/plan/work-assess.test.mjs, test/work/plan/work-assess-range.test.mjs, test/loop/plan/loop-runs-the-plan.test.mjs, test/loop/plan/work-start.test.mjs, test/loop/plan/work-stop-resume.test.mjs, test/arch/loop/index.mjs, packages/work/src/plan-gate.mjs, packages/work/src/commands/item-status.mjs, test/bundle/yarn-installation.test.mjs, test/arch/loop/acd-delivery-unit.test.mjs, packages/work/src/delivery-transition.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/range-plan.mjs, packages/work/src/insertion/scaffold.mjs, packages/work/src/review-capture.mjs, packages/work/src/lifecycle.mjs, packages/foundation/src/fs.mjs, packages/contracts/src/decision-record.mjs, test/support/loop/code-review-fixture.mjs, test/arch/loop/acd-loop-reads-the-plan.test.mjs, test/arch/work/acd-number-null-safe.test.mjs, packages/work-loop/src/decision-review/driver.mjs]
files: [packages/contracts/src/work-plan.mjs, packages/work/src/readiness.mjs, packages/work/src/commands/next.mjs, packages/work/src/commands/assess.mjs, packages/work/src/plan-store.mjs, packages/work/src/range-assess.mjs, packages/work/src/doctor/loop-ready.mjs, packages/work-loop/src/engine.mjs, packages/work-loop/src/plan-steps.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/commands/start.mjs, packages/work-loop/src/commands/lifecycle.mjs, packages/work-loop/src/dispatch.mjs, packages/work-loop/src/wave.mjs, packages/work-graph/src/checks.mjs, packages/work/test/readiness.test.mjs, test/work/plan/work-assess.test.mjs, test/work/plan/work-assess-range.test.mjs, test/loop/plan/loop-runs-the-plan.test.mjs, test/loop/plan/work-start.test.mjs, test/loop/plan/work-stop-resume.test.mjs, test/arch/loop/acd-delivery-unit.test.mjs, test/arch/loop/index.mjs, packages/work/src/plan-gate.mjs, packages/work/src/commands/item-status.mjs, packages/work-loop/src/commands/drive.mjs, packages/work/src/delivery-transition.mjs, test/bundle/yarn-installation.test.mjs, packages/contracts/src/delivery.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/work-loop/src/cycle.mjs, packages/work-loop/src/range-plan.mjs, packages/work/src/insertion/scaffold.mjs, test/arch/work/acd-plan-written-only-by-assess.test.mjs, test/arch/work/acd-number-null-safe.test.mjs]
---
# 236/03 · Build directly and preserve obligations through escalation

## User story

As an operator, I want a routine milestone to run directly and to escalate in place when required so that I keep the work already done and every outstanding obligation.

## Tasks

- [x] `tasks/00_direct-run.feature` — Start, stop and resume the right unit in a mixed stream.
- [x] `tasks/01_escalation.feature` — Reassess in place without losing mandatory work.

## Notes

Check the owner before dispatch, resume and reassessment. Confirmed mandatory requirements take precedence over defaults. Preserve a separate approval even when the method changes. Security review covers scope changes and downgrade refusal.
