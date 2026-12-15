---
doc: verification
updated: 2026-12-15
---
# 236 · Spec delivery verification

## Fitness functions

On 2026-12-15 a disposable Node process changed one source read at a time.
Each control rejected the change. Restoring the original reader and rerunning
the same control passed in each case. The fourth control also mutates a disposable copy of the index reader
in memory and checks that the assertion rejects it.

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23601 | `test/arch/work/acd-delivery-resolution.test.mjs` | passed | Inserted a project delivery read in readiness. The control reported “work/src/readiness must read recorded delivery independently of the project default”. |
| FF-23602 | `test/arch/loop/acd-delivery-unit.test.mjs` | passed | Substituted a story-only scope selector in the scheduler. The missing shared scope call failed the assertion for `work-loop/src/plan-steps`. |
| FF-23604 | `test/arch/memory/acd-lesson-source.test.mjs` | passed | Substituting a direct RETROSPECTIVE read for the owner lookup triggered “index must use the owning lesson source”. |
| FF-23603 | `test/arch/work/acd-spec-acceptance.test.mjs` | passed | Replaced the proof request with an early transition. The control reported “missing or out-of-order acceptance step await spec.requireProof(”. |
