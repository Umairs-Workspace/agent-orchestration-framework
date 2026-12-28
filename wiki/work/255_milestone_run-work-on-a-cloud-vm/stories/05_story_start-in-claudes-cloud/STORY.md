---
type: story
number: 05
slug: start-in-claudes-cloud
title: "Start an item in Claude's cloud"
parent: 255
status: in-review
owner: product-owner
created: 2026-12-28
updated: 2026-12-28
schema: 1
aofVersion: 0.1.0
depends: []
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-008, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-009, packages/cloud/src/exec.mjs, packages/cloud/src/pool.mjs, packages/cloud/test/support/fixtures.mjs]
files: [packages/cloud/src/commands.mjs, packages/cloud/src/run.mjs, packages/cloud/src/check.mjs, packages/cloud/src/observe.mjs, packages/cloud/src/collect.mjs, packages/cloud/src/records.mjs, packages/cloud/src/settings.mjs, packages/cloud/src/work-repository.mjs, packages/cloud/src/github.mjs, packages/cloud/src/project.mjs, packages/cloud/src/claude/check.mjs, packages/cloud/src/claude/start.mjs, packages/cloud/src/claude/message.mjs, packages/cloud/src/claude/status.mjs, packages/cloud/src/exec.mjs, packages/cloud/README.md, packages/cloud/scripts/test-linux.sh, packages/cloud/test/claude.test.mjs, packages/cloud/test/claude-check.test.mjs, packages/cloud/test/exec.test.mjs, packages/cloud/test/check.test.mjs, packages/cloud/test/run.test.mjs, packages/cloud/test/settings.test.mjs, packages/cloud/test/collect.test.mjs, packages/cloud/test/support/operator.mjs, packages/cloud/test/support/bin/claude, packages/cloud/test/support/bin/gh, packages/cloud/test/container/world.mjs, packages/cloud/test/container/cloud-run.container.mjs, packages/core/test/application.test.mjs, test/fixtures/application/command-inventory.json, test/arch/cloud/index.mjs, test/arch/cloud/support.mjs, test/arch/cloud/acd-cloud-claude-route-holds-no-secret.test.mjs, test/arch/cloud/acd-cloud-config-is-machine-only.test.mjs, test/arch/cloud/acd-cloud-destroys-after-push.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/yarn-installation.test.mjs, scripts/workspace-runtime-audit.json]
---
# 255/05 · Start an item in Claude's cloud

## User story

As an operator, I want `aof cloud claude run <ref>` to start an item in a Claude cloud session, so that I don't create branches and paste messages by hand for every item.

## Tasks

- [x] `tasks/00_name-the-place.feature` — The command names the place
- [x] `tasks/01_check-first.feature` — Check before a Claude cloud run
- [x] `tasks/02_start-a-session.feature` — Start an item in a Claude cloud session

## Notes

From the two sessions started by hand (software-factory 05 and voice-vox-core 019). A repository the GitHub App did not cover is what stopped 019.

The three open questions, answered at refine:

- *A slash command as the first message* does not matter. The message is plain words, and the session runs aof's command itself.
- *An environment for each repository* is possible: Claude reads `remote.defaultEnvironmentId` from a repository's own settings too.
- *Which repositories the GitHub App covers* cannot be seen with the operator's `gh`. The check says so and where to look.

Older scenarios of 255/00 name `aof cloud check`. ADR-008 renames it, and they stay as they were accepted.
