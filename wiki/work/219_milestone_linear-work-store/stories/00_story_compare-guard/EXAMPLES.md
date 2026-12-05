# 219/00 · Compare guard — example map

## R1 · A definition may declare how its board is guarded, polled and previewed, and existing definitions load unchanged
- E1 · The Azure and alternate definitions declare none of the new keys. Both load as guard provider with a 5,000 ms poll interval, and their 209/05 replays pass unchanged [proposed]
- E2 · A definition declaring "guard: compare" and "poll.intervalMs: 30000" loads, and the workspace's board observation polls every 30 seconds [proposed]
- E3 · A definition declaring "guard: optimistic" is refused with work-board-definition-invalid naming /guard [proposed]
- E4 · A definition declaring "capabilities.dryRun: previewChanges" whose module has no previewChanges export is refused naming dryRun and previewChanges [proposed]

## R2 · On a compare board, AOF reads a linked item before it writes, and a moved revision is handled as a refusal
- E5 · 17/02 is linked to board item L-411 acknowledged at revision 6. A teammate retitles L-411 (revision 7) before AOF moves 17/02 to in-review. AOF reads revision 7, writes nothing and records a stop naming 17/02, L-411 and revision 7 [proposed]
- E6 · A teammate only comments on L-411 (revision 7, no tracked value changed). AOF acknowledges revision 7, reads again, writes in-review once without an expected revision, and the status change lands [proposed]
- E7 · AOF's in-review write is applied but the readback shows a different title. Nothing is acknowledged and the status change reports work-board-values-unverified [proposed]

## R3 · An edit AOF's own write overwrote is still caught by the next poll
- E8 · AOF reads L-411 at revision 6, a teammate moves it to Done at revision 7, and AOF's in-review write lands at revision 8 and reads back verified. The next poll reports revision 7 as made by another identity and records a stop on 17/02 at revision 7, though the board shows AOF's values [proposed]
- E9 · The next poll reports revision 8 as made by AOF's own identity. No stop is recorded [proposed]
- E10 · After AOF's acknowledged revision 8, a teammate sets L-411 to In Review, the value AOF intends (revision 9). No stop is recorded and revision 9 is acknowledged, as on Azure [proposed]

## R4 · A board that refuses stale writes itself behaves as before, and messages name no provider
- E11 · On the Azure board a status change sends one guarded write with the expected revision and no read before it, as in 209 [proposed]
- E12 · Board item L-411 linked to 17/02 is deleted. The status change is refused with work-board-conflict saying the item was deleted on the board and to restore it there before "aof work resync-board 17/02". The message does not mention a recycle bin [proposed]

## Questions
- Q1 · technical · defaulted ADR-002 · Which foreign changes does the poll latch whatever the board's values? One by another identity with a revision after the revision AOF read before its last write and no later than the revision it then acknowledged, which is the window in which AOF's write overwrote it. A change after the acknowledged revision is judged by its values, as on Azure (209/03 Q1), so E10 is not a stop.
- Q2 · technical · defaulted ADR-001 · Which poll interval wins? An interval the caller passes explicitly (tests), then the definition's poll.intervalMs, then 5,000 ms.
- Q3 · technical · defaulted ADR-001 · Does anything call dryRun in this story? No. It is validated, loaded and exposed with the board's capabilities. Its first caller is 219/02.
- Q4 · technical · defaulted ADR-002 · Does the read before the write run inside the journal's write claim? Yes, as every 209 write does. The poll still reads outside it (209/03 R2).
