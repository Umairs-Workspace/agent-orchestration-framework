# 224/03 · Example map

## R1 · The verb previews by default and writes nothing
- E1 · `aof mesh rekey --from a1 --to c9` lists each store's moves, collisions, blockers and the history it leaves, and every store and file on the node is unchanged afterwards [proposed]
- E2 · Nothing on the node names "a1". The verb answers that nothing names "a1" on this node [proposed]
- E3 · "c9" has no descriptor, row or pin on this node. The preview says "c9" is new to this node, and does not refuse [proposed]

## R2 · `--apply` carries out the preview's plan, store by store, and records it
- E4 · After `--apply` the move's record is at `rekeys/a1--c9.json`, and running the preview again lists nothing to move [proposed]
- E5 · The file stores fail after the projection store has committed. The verb exits non-zero and names the store that failed; the project still resolves "a1"; running `--apply` again finishes the move [proposed]
- E6 · The output ends by saying to restart the node, and to rekey every worker before the control node [proposed]

## R3 · The apply refuses when it cannot be safe
- E7 · The desktop app's daemons hold the launcher lock as pid 4242. `--apply` refuses with `rekey-daemon-running`, names pid 4242 and writes nothing, while the preview still runs [proposed]
- E8 · Assignment "as-9" is running under "a1". `--apply` refuses, lists the blocker, and writes nothing in any store [proposed]
- E9 · `--from c9 --to c9` is refused as the same id; `--from ../a1` is refused as a malformed id [proposed]

## R4 · A real duplicate is merged on the control node and on a worker
- E10 · On the Windows control node and on a worker, after the rekey and a restart, the fleet and the board show one workspace with its full item and dispatch history, and the preview lists nothing under the duplicate [proposed]

## Questions
- Q1 · technical · defaulted ADR-002 · Where is the move's record kept? Under the mesh root, as `rekeys/<from>--<to>.json`.
- Q2 · technical · defaulted ADR-002 · Is an unknown `--to` refused? No: the preview says it is new to the node, so a typo shows before the apply.
- Q3 · technical · defaulted ADR-005 · Does a rekey on the control reach the workers? No: it runs on one node, and the output names the order.
