---
type: story
number: 02
slug: rekey-files-and-identity
title: "The runtime files, the pins and the checkouts move a duplicate id onto the canonical one"
parent: 224
depends: [224/00]
status: not-started
adrs: [ADR-002, ADR-003, ADR-006]
owner: product-owner
created: 2026-12-07
updated: 2026-12-07
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-001, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-002, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-003, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-006, packages/mesh/src/workspace-keyed-places.mjs, packages/mesh/src/global-node-registry.mjs, packages/mesh/src/worker-repo-admission.mjs, packages/mesh/src/repo-marker.mjs, packages/mesh/src/workspace-identity.mjs, packages/foundation/src/fs.mjs, packages/core/src/application/bindings/loop/ask-request.mjs, packages/core/src/application/bindings/loop/stop-request.mjs, packages/core/src/application/bindings/mesh/worker-repo-admission.mjs, packages/mesh/test/support/mesh-services.mjs, test/mesh/identity/mesh-identity-cli-face.test.mjs]
files: [packages/mesh/src/rekey-file-participants.mjs, packages/mesh/package.json, packages/work-loop/src/ask-request.mjs, packages/work-loop/src/stop-request.mjs, packages/work-loop/test/services.test.mjs, test/mesh/identity/workspace-rekey-files.test.mjs, test/mesh/identity/index.mjs]
---
# 02 · The runtime files, the pins and the checkouts move a duplicate id onto the canonical one

## User story

As the operator, I want the files under the mesh root, each workspace's pinned id and the managed
checkouts to move from the duplicate id to the canonical one, so that after a restart every daemon
on the node resolves the canonical id and nothing re-creates the duplicate.

## Tasks

- [ ] [The descriptor files and the loop records move](tasks/00_runtime-records-move.feature)
- [ ] [The pin, the repo marker and the managed checkout move](tasks/01_identity-moves.feature)

## Notes

- The loop records keep their one home (FF-13001). The ask and stop request modules each gain a
  rekey of their own records, and the participant here composes those. Nothing outside those two
  modules spells `loop-asks`, `loop-stops`, `loop-resumes` or `loop-starts`.
- Every collision example here has the canonical file written later than the duplicate's, so it
  holds under either answer to 224/01 Q1. The rule lives in the register's `collisionWinner` (224/00), and
  this story applies whichever rule that question settles.
