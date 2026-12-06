# 219/08 · Completion clears board documents

## Mechanism

The archive door in `board-placement.mjs` refuses every board today. Under `documents: board` it
runs four steps inside the journal's write claim instead:

1. **Refuse a conflict.** Any latched conflict on the item or a descendant refuses the archive,
   naming the item and its resync command.
2. **Push.** 06's push runs for the item and its descendants.
3. **Check.** 06's `pull --check` runs for the same set and must report no difference. An uploaded
   SVG is compared by its SHA-256.
4. **Delete and move.** The board-held files are deleted (06's board-held set, never a pattern
   kept here), then the file store's archive move moves what remains.

Steps 2 and 3 write nothing locally. A failure in any step stops before step 4. Find and list keep
answering an archived item from the board, as they do for any board item whose folder holds no
record document. A board without `documents: board` keeps today's refusal, and file mode is
untouched.

## Verification step

`test/work/board-archive.test.mjs` archives a milestone over the recorded Linear workspace, with
the workspace and `HOME` isolated. It covers the clean path, a teammate's edit between push and
check, an unreachable board and a latched conflict, then inspects `archive/`. The golden lanes'
archive refusal on Azure and alternate must still hold, and the file-mode archive cases still pass.

## Out of scope

Archiving on a board that keeps documents in the repository. Unarchiving. Deleting anything on Linear.
