# 239/02 · Catch missed regressions before trusting automatic selection — build plan

## Mechanism

Compare independently labelled incidents and recorded CI outcomes with the same planner. Publish missed cases, fallback and cost, and retain an advisory verdict on unproven rules.

## Verification step

Exercise both sides of the decision in a controlled fixture. Replay the 236 CLI, golden and board failures alongside a small fix and a deletion. A new missed comparison disables narrowing for that rule and unavailable evidence stays unknown.
Check the user-facing result and the actual work performed.

## Out of scope

Changing the delivery method or bypassing independent approvals.
