# 224/02 · Example map

## R1 · A workspace descriptor moves to the canonical id's file name
- E1 · Only `workspaces/a1.json` exists. After the apply, `workspaces/c9.json` exists with workspace id "c9" and the same project root, and `a1.json` is gone [proposed]
- E2 · Both files exist, "a1" published 2026-08-01 and "c9" published 2026-09-01. `c9.json` is unchanged, `a1.json` is gone, and its content is listed as the losing record [proposed]

## R2 · A loop record that names the duplicate id is rewritten in place
- E3 · The ask for run "r-1" names workspace "a1". After the apply it names "c9", and its question, state and answer are unchanged [proposed]
- E4 · The start request `loop-starts/a1--224.json` becomes `loop-starts/c9--224.json` and names workspace "c9" [proposed]
- E5 · `loop-starts/a1--224.json` was requested at 2026-08-01 and `loop-starts/c9--224.json` at 2026-09-01. The "c9" request stays and the "a1" request is listed as the losing record [proposed]
- E6 · The ask for run "r-2" names workspace "b2". It is untouched [proposed]

## R3 · Every workspace that resolves to the duplicate id is pinned to the canonical one
- E7 · The project at `/repo` pins `mesh.workspaceId: "a1"`. After the apply it pins "c9", and no other key in its config has changed [proposed]
- E8 · The project at `/repo` has no pin and its path derives "a1". After the apply it pins "c9" [proposed]
- E9 · `mesh.repo.workspaceId` is "a1" and `published` is true. After the apply the marker names "c9" and is still published [proposed]

## R4 · A managed checkout is moved and never deleted
- E10 · Only `checkouts/a1` exists. After the apply it is `checkouts/c9`, and its config pins "c9" [proposed]
- E11 · Both `checkouts/a1` and `checkouts/c9` exist. The preview lists a blocker naming both directories, and an apply moves nothing anywhere [proposed]

## Questions
- Q1 · technical · defaulted ADR-006 · When the node holds a checkout under both ids, does the rekey delete one? No: a checkout may hold unpushed work, so the apply is blocked until the operator removes one.
- Q2 · technical · defaulted ADR-003 · Do descriptor and loop-record collisions follow the same winner rule as the store rows? Yes: one rule for every place in the move.
- Q3 · technical · defaulted ADR-006 · Is a path-derived workspace given a pin, or left to derive? It is given a pin, because otherwise it re-derives the duplicate id on the next publish.
