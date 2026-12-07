# 219/04 · Control-only boards

## Mechanism

The schema gains an optional `access` key, `control` or `any`, defaulting to `any`. Split
`loadBoardDefinition` so that reading and validating the YAML is its own export, which needs no
adapter import. `work-item-store.mjs` then exports a `boardAccess(workspace)` answer (`none` for
files, otherwise the definition's access) that mesh code can call without selecting a store.

Three mesh doors read it, each beside a check it already makes:

- **Assignment.** `resolveTarget` already refuses an unknown node and a node without the repo.
  Add the third refusal, `assignment-board-control-only`, when the workspace's access is `control`
  and the target is not the control node (`mesh.relay.controlNode`). The fleet UI's code table maps
  it to 409, beside `assignment-repo-unavailable`. Inject `boardAccess` through the core binding, as
  the other assignment dependencies are.
- **Observation.** The launcher already knows whether it is the control (`issuanceAuthority`). Pass
  that to `createWorkItemObservations`, and have the lazy board store's `observe` arm nothing when
  the node is not the control and the access is `control`.
- **Preflight.** The board-access check already lists each board workspace before it spawns a
  probe. On a node that is not the control, a control-only workspace becomes a named skip, and no
  probe is spawned for it. `isControlNode` is already injected. Add `boardAccess` beside it.

## Verification step

Extend the existing suites rather than adding new files. In `mesh-assign-repo-gate.test.mjs`,
assign an item from a control-only fixture workspace to a worker and then to the control. In
`mesh-ui-assign-gates.test.mjs`, check the 409. In `projections.test.mjs`, arm observations as a
worker and as the control and count the arms. In the preflight test, run the board row as a worker
and confirm that no probe line is spawned. Then run the 209/04 and 209/05 cases unchanged.

## Out of scope

Routing a worker's board reads and writes through the control node (a later item). The Linear
definition declaring the key (219/01).
