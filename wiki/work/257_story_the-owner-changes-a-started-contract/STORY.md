---
type: story
number: 257
slug: the-owner-changes-a-started-contract
title: "The owner can change what a started story is measured against, and an agent cannot"
status: done
owner: product-owner
created: 2026-12-31
updated: 2026-12-31
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md#ADR-001, packages/work/src/ratchet.mjs, packages/work/src/commands/board-init.mjs, packages/work-loop/src/ask.mjs]
files: [.agents/skills/aof-build/procedure.md, .aof/aof.apply-journal.json, .aof/aof.lock.json, .claude/commands/aof/build.md, .opencode/commands/aof/build.md, docs/acd.md, packages/acd/assets/commands/build.md, packages/acd/assets/manifest.json, packages/acd/assets/v2/commands/build.md, packages/acd/assets/v2/variants/codex/workflow.md, packages/acd/assets/variants/codex/workflow.md, packages/core/src/application/assemble.mjs, packages/core/src/application/bindings/command-core.mjs, packages/core/src/application/bindings/commands/item-status.mjs, packages/core/src/application/bindings/commands/ratchet.mjs, packages/core/src/application/bindings/commands/resume.mjs, packages/core/test/application.test.mjs, packages/work/package.json, packages/work/src/commands.mjs, packages/work/src/commands/item-status.mjs, packages/work/src/commands/ratchet.mjs, packages/work/src/commands/rescope.mjs, packages/work/src/contract-snapshot.mjs, packages/work/src/owner-approval.mjs, packages/work/src/records.mjs, scripts/workspace-runtime-audit.json, test/arch/testing/acd-source-directory-budget.test.mjs, test/arch/work/acd-in-review-runs-the-ratchet.test.mjs, test/arch/work/acd-work-command-cli-bijection.test.mjs, test/arch/work/acd-work-command-route-coverage.test.mjs, test/bundle/yarn-installation.test.mjs, test/command/command-core-contract.test.mjs, test/fixtures/application/command-inventory.json, test/golden/baselines/work-init/default/project/.agents/skills/aof-build/procedure.md.golden, test/golden/baselines/work-init/default/project/.claude/commands/aof/build.md.golden, test/golden/baselines/work-init/default/project/.opencode/commands/aof/build.md.golden, test/support/work/ratchet-fixture.mjs, test/work/gate/index.mjs, test/work/gate/work-ratchet.test.mjs, test/work/gate/work-rescope.test.mjs, test/work/work-item-status-lifecycle.test.mjs, wiki/work/228_milestone_work-execute-controls-run-in-the-loop/ARCHITECTURE.md]
---
# 257 · The owner can change what a started story is measured against, and an agent cannot

## User story

As **the owner of a story whose build has started**,
I want **to approve my own change to its tasks once, in my own terminal, in a way no agent can do for me**,
so that **my decision does not stop the work, and a build that deletes its own scenarios still cannot pass.**

## Tasks

- [x] `tasks/00_the-owner-approves-tasks-leaving.feature` — `aof work rescope` records the approval and the pinned contract loses exactly those tasks
- [x] `tasks/01_base-over-a-pinned-contract-is-the-owners.feature` — `--base` over a pinned contract asks for the same approval

## Notes

The contract ratchet pins a story's tasks at its first run and never pins them again. When the owner moved tasks out
after that, the move to review was refused the same as for a build that had deleted its own scenarios. The only way
through was `--base` at each later move, and an agent could use it as easily as the owner. Seen in another project on
31 December 2026.

The operator asked for the approval step first, and then for `--base` to be the owner's too. This story was written
after the first half was built. The decision is 228/ADR-001, amendments 6 and 7, and the control is FF-22801.

**The limit.** This stops an agent that follows its tools, not one that sets out to forge the approval. That one runs
as the same user, so it could fake a terminal or move the git ref itself.

**Not changed.** `--base` where nothing is pinned still needs no approval. A story is pinned at its first run, so
this is only a story whose build started before pins existed.
