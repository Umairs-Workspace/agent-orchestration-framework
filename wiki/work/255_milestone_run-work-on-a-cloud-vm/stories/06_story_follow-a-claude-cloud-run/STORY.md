---
type: story
number: 06
slug: follow-a-claude-cloud-run
title: "Follow a Claude cloud run and bring it home"
parent: 255
status: in-progress
owner: product-owner
created: 2026-12-28
updated: 2026-12-29
schema: 1
aofVersion: 0.1.0
depends: [255/05]
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-006, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-009, wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-010, packages/cloud/src/claude/check.mjs, packages/cloud/src/exec.mjs, packages/cloud/src/project.mjs, packages/work/src/identity.mjs, packages/work/src/records.mjs, test/arch/cloud/support.mjs]
files: [packages/cloud/src/commands.mjs, packages/cloud/src/observe.mjs, packages/cloud/src/collect.mjs, packages/cloud/src/bring-home.mjs, packages/cloud/src/records.mjs, packages/cloud/src/github.mjs, packages/cloud/src/claude/status.mjs, packages/cloud/src/claude/message.mjs, packages/cloud/src/claude/start.mjs, packages/cloud/src/claude/send.mjs, packages/cloud/src/claude/collect.mjs, packages/cloud/README.md, packages/cloud/test/claude.test.mjs, packages/cloud/test/claude-follow.test.mjs, packages/cloud/test/claude-collect.test.mjs, packages/cloud/test/collect.test.mjs, packages/cloud/test/support/operator.mjs, packages/cloud/test/support/bin/claude, packages/cloud/test/support/bin/gh, packages/core/test/application.test.mjs, test/fixtures/application/command-inventory.json, test/arch/cloud/acd-cloud-claude-route-holds-no-secret.test.mjs, test/arch/cloud/acd-cloud-destroys-after-push.test.mjs, test/arch/testing/acd-source-directory-budget.test.mjs, test/bundle/yarn-installation.test.mjs, scripts/workspace-runtime-audit.json]
---
# 255/06 · Follow a Claude cloud run and bring it home

## User story

As an operator, I want to see whether a Claude cloud run is moving, stuck or finished, and send it a message, so that I don't watch a browser tab.

## Tasks

- [ ] `tasks/00_see-how-it-goes.feature` — See how a Claude cloud run is going
- [ ] `tasks/01_say-something.feature` — Send a Claude cloud run a message
- [ ] `tasks/02_bring-it-home.feature` — Bring a Claude cloud run home

## Notes

The open question, how aof notices a session that stops before it commits, was answered at refine: by time (ADR-010). A run is `quiet` after 20 minutes without a
first commit, or 60 without a new one.

A scenario of 255/05 says that `logs`, `stop` and `collect` refuse a run in Claude's cloud. This story replaces it, and it stays as it was accepted.
