# 239/06 · Recover verified progress after an interruption — build plan

## Mechanism

Persist the planned inventory and atomic checkpoints in the sharded runner. Recover the matching report at the gate even after a hard interruption and preserve logs. Exercise a small real fixture.

## Verification step

Exercise both sides of the decision in a controlled fixture. Interrupt a packed group and finish only incomplete safe units with each case counted once. A missing or corrupt report after a forced stop preserves the unfinished result.
Check the user-facing result and the actual work performed.

## Out of scope

Changing the delivery method or bypassing independent approvals.
