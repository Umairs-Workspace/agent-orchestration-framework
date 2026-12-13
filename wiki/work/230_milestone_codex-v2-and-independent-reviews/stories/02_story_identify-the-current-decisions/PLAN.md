# 02 · A milestone and its stories share one review of the current decisions

## Mechanism

Resolve a nested story to its milestone before comparing evidence. Read complete ADR
blocks and the existing five decision fields with optional Stage. Keep unmarked entries
unless the originating run establishes build or verify. Treat an attempted removal of a
reviewed member as a change even if the entry now claims an operational stage.

Return a versioned revision over the owner and sorted kind, ID and content pairs, together
with the member hashes. Compare against the supplied last known membership so a missing
document remains distinguishable from a first empty set. Keep bad input distinguishable
from both. Let consumers use the same comparison for a verdict or a revision-bound waiver.

## Verification step

Use the shipped register grammar and real ADR headings in a milestone with two children.
Check both children against one review. Add a verify entry, then a late refinement choice.
Only the latter should invalidate coverage. Remove the register and repeat the comparison
with the previous evidence. It must still name the missing members. Run doctor on a duplicate
and an incomplete entry and check that historical example anchors still resolve.

## Out of scope

- Scheduling, launching and recording reviewer sessions, collecting answers and enforcing build admission.
- Writing Stage in generated instructions. Story 06 owns that integration.
