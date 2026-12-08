---
type: story
number: 03
slug: rekey-verb
title: "The operator previews and applies a rekey with one verb, on each node"
parent: 224
depends: [224/00, 224/01, 224/02]
status: not-started
adrs: [ADR-001, ADR-002, ADR-005, ADR-007]
owner: product-owner
created: 2026-12-07
updated: 2026-12-07
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-001, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-002, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-005, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-007, packages/mesh/src/workspace-keyed-places.mjs, packages/mesh/src/rekey-sqlite-participants.mjs, packages/mesh/src/rekey-file-participants.mjs, packages/mesh/src/launcher-lock.mjs, packages/mesh/src/commands/resync.mjs, packages/mesh/src/commands/recover-push.mjs, packages/core/src/application/bindings/commands/mesh/recover-push.mjs, packages/core/src/application/bindings/mesh/launcher-lock.mjs, packages/core/src/application/bindings/effects/journal.mjs, packages/core/src/application/bindings/loop/ask-request.mjs, packages/core/src/application/bindings/loop/stop-request.mjs, packages/core/src/application/bindings/mesh/worker-repo-admission.mjs, packages/foundation/src/fs.mjs, scripts/prune-projection.mjs, test/mesh/mesh-recovery-push.test.mjs]
files: [packages/mesh/src/workspace-rekey.mjs, packages/mesh/src/commands/rekey.mjs, packages/mesh/src/commands/contribution.mjs, packages/mesh/package.json, packages/core/src/application/bindings/commands/mesh/rekey.mjs, packages/core/src/application/bindings/commands/mesh/contribution.mjs, test/fixtures/application/command-inventory.json, test/arch/store/acd-rekey-reads-the-register.test.mjs, test/arch/store/index.mjs, test/mesh/identity/mesh-rekey-verb.test.mjs, test/mesh/identity/index.mjs, .claude/rules/build-deploy-restart.md]
---
# 03 · The operator previews and applies a rekey with one verb, on each node

## User story

As the operator, I want `aof mesh rekey --from <duplicate> --to <canonical>` to show me everything
it would move, and to move it only when I add `--apply`, so that I can merge a duplicate id on the
Windows control node and on each worker without losing history or leaving the old id behind.

## Tasks

- [ ] [Preview by default, apply on request, and record the move](tasks/00_preview-and-apply.feature)
- [ ] [The apply refuses when it cannot be safe](tasks/01_apply-refusals.feature)
- [ ] [A real duplicate is rekeyed on the control node and on a worker](tasks/02_live-rekey.feature)

## Notes

- FF-22403 lands with this story, because its subject is the composition of every participant.
- The runbook goes into `.claude/rules/build-deploy-restart.md`, next to the restart flow it uses:
  quit the app, preview, apply, relaunch, with the workers before the control.
- This MacBook holds no duplicate ids, so task 02 is run on the Windows control node and on a
  worker (SPEC, Dependencies).
