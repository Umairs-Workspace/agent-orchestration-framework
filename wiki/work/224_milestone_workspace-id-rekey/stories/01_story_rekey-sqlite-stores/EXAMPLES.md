# 224/01 · Example map

## R1 · Every row the duplicate id holds in the projection store moves to the canonical id
- E1 · "a1" holds 12 item rows, 3 doc rows and 2 finished assignments, and "c9" holds nothing. The preview lists 17 moves across 3 tables; after the apply "a1" holds no row and "c9" holds all 17 [proposed]
- E2 · The finished assignment "as-7" moves to "c9" and its directive, keyed by "as-7", is listed as following it with nothing rewritten [proposed]
- E3 · A store that has never created the branch table previews and applies without an error and lists no branch rows [proposed]

## R2 · A key held under both ids keeps one row, and the losing row is reported and kept
- E4 · Item 42's row is held under both ids, "a1" written 2026-08-01 and "c9" written 2026-09-01. The "c9" row stays, and the preview lists both rows as a collision [stated Q1]
- E5 · Item 42's branch is "aof/mesh/42-abc" under "a1", written 2026-09-01, and "aof/mesh/42" under "c9", written 2026-07-01. After the apply, item 42's branch under "c9" is "aof/mesh/42-abc", and "aof/mesh/42" is reported as the losing record [stated Q1]
- E6 · Item 42's row under "a1" and under "c9" carry the same write time. The "c9" row stays [stated Q1]
- E7 · Every losing row appears whole in what the apply hands back, so nothing is deleted without being reported [proposed]

## R3 · Live dispatch under the duplicate id blocks the apply
- E8 · Assignment "as-9" for item 42 is running under "a1". The preview lists it as a blocker by assignment id and item, and an apply moves nothing [proposed]
- E9 · A recovery push for "as-3" is still requested under "a1". It is listed as a blocker [proposed]
- E10 · Assignment "as-5" under "a1" was withdrawn. It moves with the other finished assignments [proposed]

## R4 · The journal follows the id that its reactors read
- E11 · An owed event's payload names workspace "a1" and its collapse key is "ws:a1". After the apply the payload names "c9" and the collapse key is "ws:c9" [proposed]
- E12 · The event id "workspace-changed:a1:d1" is unchanged after the apply, and the preview lists it as history left in place [stated Q2]
- E13 · An event whose payload names workspace "b2" is untouched [proposed]

## Questions
- Q1 · business · answered · When one item's record is held under both the duplicate id and the canonical id, which record survives the move: the one written most recently (a tie goes to the canonical id), or always the canonical id's? Settles E5. Most recent keeps a newer branch for the next dispatch, which matters because building on an older branch is a known wrong-base failure. Canonical-always is simpler to explain, but it loses the duplicate's newer value whenever one exists. Either way, the losing record is shown in the preview and kept in the move's record. Answered 2026-12-07: the most recently written record wins, and a tie or a missing time goes to the canonical id.
- Q2 · business · answered · May three kinds of history keep the old id after the move? They are: the journal's event ids, the run records committed under the work tree, and the board's cached copies of those run records. Settles E12. Nothing looks any of them up by workspace id. Rewriting the committed run records would add a commit's worth of edits to old milestones, and rewriting the event ids would break the links each owed step holds to its event. If you answer no, "nothing names the old id" covers them too, and the rekey also rewrites the cached copies and the committed records. Answered 2026-12-07: yes, all three stay as history, and the preview lists them.
- Q3 · technical · defaulted ADR-004 · Does a running assignment under the duplicate id block the apply, or move with the rest?
- Q4 · technical · defaulted ADR-002 · Does the journal move in the same transaction as the projection store? No: it is a separate database, and each store has its own transaction.
