# 224 · A duplicate workspace id can be moved onto the canonical one across every store, and nothing is lost or left behind — Outcome

## Delivered

### A duplicate workspace id is merged on a node, end to end
On a node that holds one repository under two ids, `aof mesh rekey` previews and then applies the move of every row, event, record, pin and checkout onto the canonical id, and afterwards the fleet lists the workspace once with its items, and nothing but the history ADR-007 keeps names the old id. Measured live on this node on 2026-12-08 (VERIFICATION, E10). The steps are m224/00/one-register-names-every-place-that-holds-a-workspace-id, m224/01/the-projection-store-s-rows-move-from-one-workspace-id-to-another, m224/01/the-journal-follows-the-id-its-reactors-read, m224/02/runtime-records-move-to-the-canonical-id, m224/02/every-workspace-that-resolves-to-the-duplicate-is-pinned-to-the-canonical-id and m224/03/one-verb-merges-a-duplicate-workspace-id-on-a-node.

### Nothing keyed by workspace id can be added without the rekey covering it
The register, its two censuses and FF-22403 together mean a new workspace-keyed table, key list or path fails the build until it is registered, and a registered `move` place fails it until exactly one participant claims it (m224/00/an-unregistered-workspace-keyed-place-fails-the-build).

## Assumptions

- **The operator names the pair** — the rekey never decides that two ids are one repository; the operator supplies `--from` and `--to`.
- **One node at a time** — each node is rekeyed on its own and nothing travels over the wire; in a mesh with workers, the output names the order (workers before the control, ADR-005).

## Gaps

### Templated SQL is invisible to fact-writer isolation
- **Status:** open
- **Discharge condition:** m42-d5's matcher resolves table names written through a template (`UPDATE ${table}`), or such writes go through a declared writer's own function.
m42-d5 finds a fact-table mutation only where the table name is spelled literally, so the rekey participant's writes to the eight projection fact tables are declared (VERIFICATION F-08) but not detected.
