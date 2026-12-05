# 219/04 · Control-only boards — example map

## R1 · A definition may declare that only control nodes reach its board
- E1 · A definition declaring "access: control" loads, and the workspace's board access reads as control [proposed]
- E2 · The Azure and alternate definitions declare no access key. Their board access reads as any node, as in 209 [proposed]
- E3 · A definition declaring "access: workers" is refused with work-board-definition-invalid naming /access [proposed]

## R2 · The control node never assigns a control-only board's items to a worker
- E4 · Workspace orchard selects a control-only board. Assigning 17/02 to worker aof-wsl is refused with assignment-board-control-only naming orchard and aof-wsl, and no assignment is minted [proposed]
- E5 · Assigning 17/02 to the control node itself is accepted [proposed]
- E6 · Workspace grove selects the Azure board with no access key. Assigning 05/01 to aof-wsl is accepted as before [proposed]

## R3 · A worker neither polls nor probes a control-only board
- E7 · Worker aof-wsl serves orchard. Its launcher arms no board poll for orchard, and aof-wsl makes no board request [proposed]
- E8 · On aof-wsl the board-access preflight row names orchard as control-only and not probed. It does not fail and starts no probe [proposed]
- E9 · On the control node the board-access preflight probes orchard as in 209/04 [proposed]

## Questions
- Q1 · technical · defaulted ADR-001 · How does a node know it is the control? By the existing comparison: mesh.relay.controlNode equals the node's own id.
- Q2 · technical · defaulted ADR-004 · What if someone runs a board verb by hand on a worker? The adapter reports its own sign-in failure by name and nothing reaches the board. Only dispatch, the poll and the preflight change here.
- Q3 · technical · defaulted ADR-001 · What does a definition with no access key mean? Any node may reach the board, which is 209's behaviour.
