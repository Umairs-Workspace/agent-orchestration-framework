---
type: story
number: 01
slug: independent-review-drive
title: "Review a story in a fresh Claude or Codex session"
parent: 222
depends: [00]
status: done
adrs: [ADR-001, ADR-002]
owner: product-owner
created: 2026-12-06
updated: 2026-12-07
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md#ADR-001, wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md#ADR-002, wiki/work/222_milestone_independent-code-review-phase/RESEARCH.md, packages/execution/src/runtime-selection.mjs, packages/execution/src/session-model.mjs, packages/work-loop/src/commands/loop.mjs, packages/work-loop/src/engine.mjs, packages/acd/assets/bundle.json, packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/work-loop/src/child-drive.mjs, packages/work/src/phase-brief.mjs, packages/work/src/phase-brief-read.mjs, packages/execution/src/runtime-session.mjs, packages/execution/src/codex-app-server.mjs, packages/execution/src/session-driver.mjs, packages/execution/src/runs.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/run-store.mjs, packages/acd/assets/commands/review.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/manifest.json, test/loop/drive-command-phase-drivers.test.mjs, test/loop/review-stays-cold.test.mjs, test/work/phase-brief-compile.test.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, packages/execution/test/runtime-session.suite.mjs, packages/execution/test/codex-app-server.suite.mjs, test/run/run-store-record.test.mjs, packages/work-loop/test/services.test.mjs, packages/core/src/application/bindings/agent-session-driver.mjs]
files: [packages/work-loop/src/commands/drive.mjs, packages/work-loop/src/commands/runtime-assets.mjs, packages/work-loop/src/child-drive.mjs, packages/work-loop/src/review-result.mjs, packages/work/src/phase-brief.mjs, packages/work/src/phase-brief-read.mjs, packages/execution/src/runtime-session.mjs, packages/execution/src/codex-app-server.mjs, packages/execution/src/session-driver.mjs, packages/execution/src/runs.mjs, packages/core/src/application/bindings/commands/drive.mjs, packages/core/src/application/bindings/run-store.mjs, packages/acd/assets/commands/review.md, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/manifest.json, test/loop/drive-command-phase-drivers.test.mjs, test/loop/review-stays-cold.test.mjs, test/work/phase-brief-compile.test.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, packages/execution/test/runtime-session.suite.mjs, packages/execution/test/codex-app-server.suite.mjs, test/run/run-store-record.test.mjs, .claude/commands/aof/review.md, .agents/skills/aof-review/SKILL.md, .agents/skills/aof-review/procedure.md, .agents/skills/aof-review/agents/openai.yaml, .codex/aof/workflows/workflow-contract.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, packages/work-loop/test/services.test.mjs, packages/core/src/application/bindings/agent-session-driver.mjs, .opencode/commands/aof/review.md, test/golden/baselines/work-init/default/project/.agents/skills/aof-review/SKILL.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-review/procedure.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/review.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/review.md.golden]
---
# 01 · Review a story in a fresh Claude or Codex session

## User story

As a builder or operator, I want a fresh reviewer to inspect the actual story change and return evidenced findings to the person or loop that owns the build, so that reviewing never silently changes the work being judged.

## Tasks

- [x] [Run the installed reviewer in a fresh session on either runtime](tasks/00_fresh-session.feature)
- [x] [Report findings without fixing the reviewed code](tasks/01_review-report.feature)
