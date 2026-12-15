---
doc: decisions
---
# 239 · Decisions

## D1 · When may a suggestion narrow acceptance?

- **Stage:** refine
- **Settles:** Automated selection policy
- **Decision:** Preserve the reviewed inventory and conservative fallback while comparing suggestions with historical failures.
- **Evidence:** SPEC.md#scope
- **Why:** Historical suggestions missed three relevant consumers in 236. A project permitting targeted regression still needs a complete case for its chosen scope.
- **Taken:** run 20261215T234440185Z-0000

## D2 · What counts toward the time target?

- **Stage:** refine
- **Settles:** Measurement window
- **Decision:** Count elapsed time from the first verification request through the decision, including failed attempts and time waiting to retry.
- **Evidence:** SPEC.md#objective
- **Why:** A restart must not hide the cost of a timeout. Report narrower checks and censored comparisons separately.
- **Taken:** run 20261215T234440185Z-0000
