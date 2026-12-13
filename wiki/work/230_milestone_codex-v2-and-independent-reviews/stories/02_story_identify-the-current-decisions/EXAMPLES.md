# 230/02 · A milestone and its stories share one review of the current decisions — example map

## R1 · Review evidence belongs to the item that owns the decisions
- E1 · Milestone 7 has ADR-001 and D1. Its current review covers both 7/2 and 7/3 [proposed]
- E2 · Standalone story 8 has identical text. Milestone 7's review cannot cover 8 [proposed]
- E3 · Milestone 9 has never made a decision. There is nothing to review [proposed]

## R2 · Refinement choices count even when their stage was never recorded
- E4 · D2 added during formulation of 7/3 changes the revision seen by 7/2 [proposed]
- E5 · A five-field D3 names only an interactive session. It counts until its origin proves an operational stage [proposed]
- E6 · A new verify entry D4 about rerunning tests leaves D1 current. Relabelling reviewed D1 as verify cannot remove it from review [proposed]

## R3 · Review follows decision content and cannot disappear with damaged records
- E7 · Reordering D1 and D2, converting line endings and recording a keep reason leave the reviewed revision current [proposed]
- E8 · D1 still has its ID but its rationale changes. The previous review no longer covers D1 [proposed]
- E9 · Deleting the only reviewed register leaves its D1 missing. The owner cannot claim a first empty set [proposed]

## Questions
