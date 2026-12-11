---
type: story
number: 01
slug: acceptance-gates-run-in-code
title: "Acceptance refuses unsigned @uat work and a red milestone audit"
parent: 228
status: in-review
owner: product-owner
created: 2026-12-09
updated: 2026-12-10
schema: 1
aofVersion: 0.1.0
adrs: [ADR-002]
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#adr-002-put-the-acceptance-gates-in-the-status-verb-unsigned-uat-work-and-a-red-scoped-audit-refuse-done, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/RESEARCH.md, packages/work/src/commands/audit.mjs, packages/work/src/feature-parse.mjs, packages/work/src/lifecycle.mjs, packages/work/src/regression-record.mjs, packages/work/src/audit/evidence.mjs, packages/core/src/application/bindings/commands/audit.mjs, packages/acd/assets/loops/instrument-audit.md, wiki/work/171_milestone_excalidraw-phase-2/VERIFICATION.md]
files: [packages/work/src/commands/item-status.mjs, packages/work/src/uat-signoff.mjs, packages/core/src/application/bindings/commands/item-status.mjs, packages/core/src/application/assemble.mjs, packages/acd/assets/templates/milestone/VERIFICATION.md, .aof/templates/work/milestone/VERIFICATION.md, packages/acd/assets/commands/verify.md, packages/acd/assets/v2/commands/verify.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/v2/variants/codex/workflow.md, .claude/commands/aof/verify.md, .opencode/commands/aof/verify.md, .agents/skills/aof-verify/SKILL.md, .agents/skills/aof-verify/procedure.md, .aof/aof.lock.json, test/golden/baselines/, packages/work/test/status-gate.test.mjs, test/work/work-item-status-lifecycle.test.mjs, test/audit/audit-command.test.mjs, test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs, test/arch/work/index.mjs, .agents/skills/aof-verify/agents/openai.yaml, .aof/templates/work/milestone/AOF.md, .aof/templates/work/milestone/ARCHITECTURE.md, .aof/templates/work/milestone/COMPLIANCE.md, .aof/templates/work/milestone/DECISIONS.md, .aof/templates/work/milestone/DESIGN.md, .aof/templates/work/milestone/RESEARCH.md, .aof/templates/work/milestone/SECURITY.md, .aof/templates/work/milestone/SPEC.md, .aof/templates/work/milestone/STATE.md, .aof/templates/work/milestone/UAT.md, .codex/aof/workflows/workflow-contract.md, packages/acd/assets/manifest.json, .aof/aof.apply-journal.json, packages/work/package.json, scripts/workspace-runtime-audit.json, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/continue-verify-autonomous-prose.test.mjs, test/golden/baselines/work-init/default/project/.agents/skills/aof-verify/procedure.md.golden, test/golden/baselines/work-init/default/project/.aof/templates/work/milestone/VERIFICATION.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/verify.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/verify.md.golden, test/golden/baselines/work-init/all-practices/project/.claude/commands/aof/verify.md.golden, test/support/loop/code-review-fixture.mjs, test/loop/loop-cap-exhaustion-carries-the-record.test.mjs, wiki/work/TECH_DEBT.md, test/notify/notify-channels.test.mjs, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md, test/support/work/auditor-record-fixture.mjs, test/run/regression-gate.test.mjs, test/work/architecture-slice.test.mjs, test/work/doctor-loop-record-lane.test.mjs, test/arch/loop/acd-loop-record-never-gates.test.mjs, test/arch/grade/acd-gate-door-lives-in-the-command-layer.test.mjs, test/arch/run/acd-run-reclaim-stale-only.test.mjs]
---
# 01 · Acceptance refuses unsigned @uat work and a red milestone audit

## User story

As an operator who signs off what only a person can judge,
I want `aof work status <ref> done` itself to refuse a story whose `@uat` work I never signed, and a milestone whose own controls stopped measuring,
so that an agent that skips a verify step cannot mark the work accepted anyway.

## Tasks

- [x] [00 · Refuse unsigned @uat work](tasks/00_refuse-unsigned-uat-work.feature)
- [x] [01 · Milestone acceptance runs its audit](tasks/01_milestone-acceptance-runs-its-audit.feature)
- [x] [02 · Verify and the template name the gates](tasks/02_verify-and-template-name-the-gates.feature)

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
