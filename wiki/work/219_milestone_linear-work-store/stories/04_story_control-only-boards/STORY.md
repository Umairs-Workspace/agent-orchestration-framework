---
type: story
number: 04
slug: control-only-boards
title: "A board only control nodes may reach keeps its work off mesh workers"
parent: 219
depends: [00]
status: done
owner: product-owner
created: 2026-12-04
updated: 2026-12-04
schema: 1
aofVersion: 0.1.0
adrs: [ADR-001, ADR-004]
reads: [wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-001, wiki/work/219_milestone_linear-work-store/ARCHITECTURE.md#ADR-004, wiki/work/219_milestone_linear-work-store/stories/01_story_linear-example/EXAMPLES.md, wiki/work/209_milestone_azure-devops-work-store/ARCHITECTURE.md#ADR-004, packages/work/src/store/board-store.mjs, packages/work/src/commands/board-access.mjs, packages/mesh/src/role.mjs, test/golden/fixtures/work-stream/azure-devops/board.yaml, test/golden/fixtures/work-stream/alternate-board.yaml]
files: [packages/work/src/store/work-board.schema.json, schemas/work-board.schema.json, packages/work/src/store/board-definition.mjs, packages/work/src/store/work-item-store.mjs, packages/mesh/src/assignment.mjs, packages/mesh/src/ui-serve.mjs, packages/mesh/src/launcher.mjs, packages/mesh/src/commands/desktop-preflight.mjs, packages/core/src/application/bindings/mesh/assignment.mjs, packages/core/src/application/bindings/commands/mesh/desktop-preflight.mjs, test/mesh/assignment/mesh-assign-repo-gate.test.mjs, test/mesh/ui/mesh-ui-assign-gates.test.mjs, test/mesh/desktop/mesh-desktop-preflight-heartbeat.test.mjs, packages/mesh/test/projections.test.mjs]
---
# 04 · A board only control nodes may reach keeps its work off mesh workers

## User story

As an operator who keeps a board's secret on control nodes only, I want the mesh to keep that
board's items, polls and access checks off worker nodes, so that no worker starts work it cannot
record on the board and no worker reports a sign-in failure that is expected.

## Tasks

- [x] [A definition declares that only control nodes reach its board](tasks/00_access-key.feature)
- [x] [The control node never assigns a control-only board's items to a worker](tasks/01_assignment-gate.feature)
- [x] [A worker neither polls nor probes a control-only board](tasks/02_worker-observation-and-preflight.feature)

## Notes

Raised at the contract by the operator's answer to 219/01 Q6 (2026-12-04): Linear's client secret
lives on control nodes only, so Linear-board items run on control nodes in this milestone. Routing
a worker's board reads and writes through the control node is a later item (STATE).

The mechanism is generic: the definition's optional `access: control` key (ADR-001, amended at
contract). Shared code names no provider. The Linear example declares the key in 219/01.
