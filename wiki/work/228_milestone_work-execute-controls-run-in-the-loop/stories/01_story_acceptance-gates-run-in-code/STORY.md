---
type: story
number: 01
slug: acceptance-gates-run-in-code
title: "Acceptance refuses unsigned @uat work and a red milestone audit"
parent: 228
status: not-started
owner: product-owner
created: 2026-12-09
updated: 2026-12-09
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-002-put-the-acceptance-gates-in-the-status-verb-unsigned-uat-work-and-a-red-scoped-audit-refuse-done, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/RESEARCH.md, packages/work/src/commands/audit.mjs, packages/work/src/feature-parse.mjs, packages/work/src/lifecycle.mjs, packages/work/src/regression-record.mjs, packages/core/src/application/bindings/commands/item-status.mjs, packages/core/src/application/bindings/commands/audit.mjs, packages/acd/assets/loops/instrument-audit.md, wiki/work/171_milestone_excalidraw-phase-2/VERIFICATION.md]
files: [packages/work/src/commands/item-status.mjs, packages/work/src/uat-signoff.mjs, packages/acd/assets/templates/milestone/VERIFICATION.md, .aof/templates/work/milestone/VERIFICATION.md, packages/acd/assets/commands/verify.md, packages/work/test/status-gate.test.mjs, test/work/work-item-status-lifecycle.test.mjs, test/audit/audit-command.test.mjs, test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs, test/arch/work/index.mjs]
---
# 01 · Acceptance refuses unsigned @uat work and a red milestone audit

## User story

As an operator who signs off what only a person can judge,
I want `aof work status <ref> done` itself to refuse a story whose `@uat` work I never signed, and a milestone whose own controls stopped measuring,
so that an agent that skips a verify step cannot mark the work accepted anyway.

## Tasks

To be authored at the Contract stage (`aof:refine 228/01`).

## Notes

- Measured at refine: no source reads `## User sign-off`. Only `verify.md` step 2 enforces
  `@uat` (RESEARCH R5). The SPEC's "establish whether" question is answered: the rule moves into
  the status verb.
- The sign-off grammar is the form already in use. The bullet's bold head starts
  `<story ref> task <NN>` and ends `: PASS`. It is pinned in the VERIFICATION template and read
  by one module (ADR-002 §1).
- The milestone move to `done` runs the scoped audit in process. An error refuses the move and a
  warning is printed (ADR-002 §2). A scoped audit took 3 s on 227 (RESEARCH R6).
- This repository's own `.aof/templates` copy is an installed artifact. It is listed here because
  the template change lands in both.
- Shares `item-status.mjs` with 00. Either can go first.
