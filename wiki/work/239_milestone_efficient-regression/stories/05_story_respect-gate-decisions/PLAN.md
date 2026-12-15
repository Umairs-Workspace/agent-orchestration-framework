# 239/05 · Stop repeated requests for the same full run — build plan

## Mechanism

Make gate launch justification, pending state, explicit reopening and decline durable for each item and launch. Include equivalent whole-tree invocations under AOF control.

## Verification step

Exercise both sides of the decision in a controlled fixture. A fourth request is already pending when a new runtime starts and no duplicate is raised. The operator declines and a new commit cannot reopen the request without explicit operator action.
Check the user-facing result and the actual work performed.

## Out of scope

Changing the delivery method or bypassing independent approvals.
