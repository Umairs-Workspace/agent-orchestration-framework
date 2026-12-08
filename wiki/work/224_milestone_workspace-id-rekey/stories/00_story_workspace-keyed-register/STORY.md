---
type: story
number: 00
slug: workspace-keyed-register
title: "Every place keyed by workspace id is registered, and the prune reaches all of them"
parent: 224
depends: []
status: not-started
adrs: [ADR-001]
owner: product-owner
created: 2026-12-07
updated: 2026-12-07
schema: 1
aofVersion: 0.1.0
reads: [wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-001, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-002, wiki/work/224_milestone_workspace-id-rekey/ARCHITECTURE.md#ADR-007, packages/mesh/src/projection-store.mjs, packages/mesh/src/store-metadata.mjs, packages/mesh/src/assignment-directive.mjs, packages/mesh/src/recovery-push.mjs, packages/mesh/src/resync.mjs, packages/mesh/src/global-node-registry.mjs, packages/mesh/src/worker-repo-admission.mjs, packages/mesh/src/session.mjs, packages/mesh/src/presence.mjs, packages/mesh/src/publisher.mjs, packages/effects/src/journal.mjs, packages/work-loop/src/ask-request.mjs, packages/work-loop/src/stop-request.mjs, packages/mesh/src/workspace-identity.mjs, test/support/read-src-files.mjs, test/arch/store/acd-workspace-identity-single-home.test.mjs, packages/mesh/test/support/mesh-services.mjs]
files: [packages/mesh/src/workspace-keyed-places.mjs, packages/mesh/package.json, packages/mesh/test/workspace-keyed-places.suite.mjs, packages/mesh/test/index.mjs, test/arch/store/acd-workspace-keyed-tables-census.test.mjs, test/arch/store/acd-workspace-keyed-records-census.test.mjs, test/arch/store/index.mjs, scripts/prune-projection.mjs, test/mesh/identity/prune-projection.test.mjs, test/mesh/identity/index.mjs]
---
# 00 · Every place keyed by workspace id is registered, and the prune reaches all of them

## User story

As the operator, I want one list of every place that holds a workspace id, checked against the
code, so that neither the rekey nor the prune can quietly miss a table the way the prune misses
five today.

## Tasks

- [ ] [The prune reaches every workspace-keyed table](tasks/00_prune-reaches-every-table.feature)

## Notes

- The register's completeness is a structural invariant, so it is enforced by FF-22401 and
  FF-22402, which land with this story, rather than by scenarios.
- The register's dispositions follow ADR-001. Until 224/01 Q2 is answered, the three `history`
  entries of ADR-007 are registered as `history`; if the answer moves any of them to `move`, that
  is a one-word change made in 224/01's build.
- The register also exports the participant contract of ADR-002: the plan-entry shapes `move`,
  `collision` and `blocker`. It exports `collisionWinner(fromRecord, toRecord)` too, the one home of
  ADR-003's rule, so that 01 and 02 apply one rule without importing each other. The rule itself
  is the one 224/01 Q1 settles, and 224/01's scenarios are its acceptance.
