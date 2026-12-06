---
type: story
number: 01
slug: native-advisor-launch
title: "Attach an eligible Claude advisor to a driven session"
parent: 221
depends: [00]
status: in-review
adrs: [ADR-001, ADR-002]
owner: product-owner
created: 2026-12-06
updated: 2026-12-06
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/221_milestone_refinement-and-continue-advisor/ARCHITECTURE.md#ADR-001, wiki/work/221_milestone_refinement-and-continue-advisor/ARCHITECTURE.md#ADR-002, wiki/work/221_milestone_refinement-and-continue-advisor/RESEARCH.md, packages/work-loop/src/commands/runtime-invocation.mjs, packages/core/src/commands/advise.mjs, packages/execution/src/runtime-selection.mjs, packages/execution/src/session-driver.mjs, packages/work-loop/src/commands/drive.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/agent-session-driver.mjs, packages/execution/test/runtime-selection.suite.mjs, packages/execution/test/driver.test.mjs, test/loop/drive-command-phase-drivers.test.mjs, test/session/agent-session-driver-runtime-dispatch.test.mjs, test/arch/session/acd-session-driver-single-home.test.mjs]
files: [packages/execution/src/runtime-selection.mjs, packages/execution/src/session-driver.mjs, packages/work-loop/src/commands/drive.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/agent-session-driver.mjs, packages/execution/test/runtime-selection.suite.mjs, packages/execution/test/driver.test.mjs, test/loop/drive-command-phase-drivers.test.mjs, test/session/agent-session-driver-runtime-dispatch.test.mjs, test/arch/session/acd-session-driver-single-home.test.mjs]
---
# 01 · Attach an eligible Claude advisor to a driven session

## User story

As a loop operator, I want eligible Claude sessions to start with my selected native advisor and incompatible selections to fail before launch so that I can tell which configuration the loop will use.

## Tasks

- [x] [Attach an eligible native advisor to the intended loop session](tasks/00_attach.feature)
- [x] [Refuse a native advisor the selected parent cannot use](tasks/01_preflight.feature)
