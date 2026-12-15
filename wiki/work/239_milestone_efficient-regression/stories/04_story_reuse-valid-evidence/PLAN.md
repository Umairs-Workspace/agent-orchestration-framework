# 239/04 · Run only the checks still needed for sign-off — build plan

## Mechanism

Extend the ledger and shared targeted check with conservative per-suite inputs, local trusted CI ingestion, missing evidence explanations and provenance. Never weaken current spec proof.

## Verification step

Exercise both sides of the decision in a controlled fixture. One reader changes and only its dependent suite must rerun under a complete mapping. A shared input change, later failure or mismatched CI environment invalidates stale passes.
Check the user-facing result and the actual work performed.

## Out of scope

Changing the delivery method or bypassing independent approvals.
