---
doc: verification
---
# 232 · Verification

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23201 | `test/arch/work/acd-guidance-approval.test.mjs` | Green | A local module hook let deferred and declined drafts through the reader. E2 and E3 found an unexpected proposal instead of an empty list. |
| FF-23202 | `test/bundle/guidance-rules.test.mjs` | Green | A process-local module hook removed the ownership check on Claude output. Applying with force then failed E2 with “Missing expected rejection.” |
| FF-23203 | `test/work/lifecycle/guidance-brief.test.mjs` | Pending | Remove decision matching and try an unrelated task |
