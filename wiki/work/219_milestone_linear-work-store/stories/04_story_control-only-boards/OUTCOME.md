
# 04 · A board only control nodes may reach keeps its work off mesh workers — Outcome

## Delivered

### A definition declares that only control nodes reach its board
The definition accepts an optional `access` key, `any` (the default) or `control`.

### The control node never assigns a control-only board's items to a worker
Assigning such a workspace's item to a worker is refused as `assignment-board-control-only`, and the fleet UI answers HTTP 409.

### A worker neither polls nor probes a control-only board
A worker arms no board poll for that workspace and makes no board request. Its desktop preflight names the workspace as control-only instead of probing it, and that is not reported as a degradation. A standalone node and a control node still poll and probe their own board.

## Assumptions

- **Role is read from the mesh configuration** — "worker" means `meshRole(config, nodeId) === "worker"`. A node with no `mesh.relay.controlNode` counts as not a worker.

## Gaps

### A worker cannot run a control-only board's items
- **Status:** open-by-decision
- **Discharge condition:** a later item routes a worker's board reads and writes through the control node (219/01 Q6, STATE).
A control-only board's items run on control nodes only.
