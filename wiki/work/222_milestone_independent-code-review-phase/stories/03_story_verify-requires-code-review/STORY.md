---
type: story
number: 03
slug: verify-requires-code-review
title: "Verify refuses a story owed a code review"
parent: 222
depends: [00, 02]
status: in-review
adrs: [ADR-003, ADR-004]
owner: product-owner
created: 2026-12-06
updated: 2026-12-07
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md#ADR-003, wiki/work/222_milestone_independent-code-review-phase/ARCHITECTURE.md#ADR-004, wiki/work/222_milestone_independent-code-review-phase/RESEARCH.md, packages/work/src/commands/item-status.mjs, packages/acd/assets/commands/verify.md, packages/acd/assets/variants/codex/workflow.md, packages/work-loop/src/review-result.mjs, packages/acd/assets/commands/review.md, packages/work/src/commands/counters.mjs, packages/execution/src/runs.mjs, packages/execution/src/session-model.mjs, test/run/regression-gate.test.mjs, test/notify/notify-channels.test.mjs, packages/core/test/bundle-runtime-variants.suite.mjs]
files: [packages/work/src/commands/item-status.mjs, packages/acd/assets/commands/verify.md, packages/acd/assets/commands/review.md, .claude/commands/aof/review.md, .agents/skills/aof-review/procedure.md, .opencode/commands/aof/review.md, test/golden/baselines/work-init/default/project/.claude/commands/aof/review.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-review/procedure.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/review.md.golden, packages/acd/assets/variants/codex/workflow.md, packages/acd/assets/manifest.json, .claude/commands/aof/verify.md, .agents/skills/aof-verify/procedure.md, .opencode/commands/aof/verify.md, .aof/aof.lock.json, .aof/aof.apply-journal.json, test/run/regression-gate.test.mjs, test/work/work-item-status-lifecycle.test.mjs, test/work/index.mjs, packages/core/test/bundle-runtime-variants.suite.mjs, test/golden/baselines/work-init/default/project/.claude/commands/aof/verify.md.golden, test/golden/baselines/work-init/default/project/.agents/skills/aof-verify/procedure.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/verify.md.golden, README.md, .agents/skills/aof-verify/SKILL.md, .agents/skills/aof-verify/agents/openai.yaml, .agents/skills/aof-review/SKILL.md, .agents/skills/aof-review/agents/openai.yaml, .codex/aof/workflows/workflow-contract.md, packages/core/src/application/bindings/commands/item-status.mjs, packages/core/src/application/assemble.mjs, test/bundle/yarn-installation.test.mjs, test/golden/baselines/work-init/all-practices/project/.claude/commands/aof/verify.md.golden, test/fixtures/application/command-inventory.json, packages/core/test/bundle.suite.mjs]
---
# 03 · Verify refuses a story owed a code review

## User story

As the operator, I want verify to stop on a story that should have had a code review and has not, so that turning code review on means every story is reviewed before it is accepted, unless I say otherwise for that one story with a reason.

## Tasks

- [x] [Refuse acceptance of a story owed a code review](tasks/00_requirement.feature)
- [x] [Skip code review for one story with a recorded reason](tasks/01_skip.feature)
