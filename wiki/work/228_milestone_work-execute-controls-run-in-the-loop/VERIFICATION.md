---
doc: verification
---
# 228 · The controls aof already built run inside the loop — Verification

## Fitness functions

| id | enforced by | result | red probe |
|---|---|---|---|
| FF-22801 | `test/arch/work/acd-in-review-runs-the-ratchet.test.mjs` | pending: lands with 228/00 | Pending. Remove the ratchet call from the in-review move, and record the failing message. |
| FF-22802 | `test/arch/work/acd-acceptance-gates-in-the-status-verb.test.mjs` | pending: lands with 228/01 | Pending. Make the move to done skip the sign-off reader, and record the failing message. |
| FF-22803 | `test/arch/run/acd-parked-run-on-done-item-reclaimable.test.mjs` | pending: lands with 228/02 | Pending. Make the ask exemption unconditional again, and record the failing message. |
| FF-22804 | `test/arch/loop/acd-phase-loop-ids-one-home.test.mjs` | pending: lands with 228/03 | Pending. Spell a phase's loop id a second time outside the table, and record the failing message. |
| FF-22805 | `test/arch/work/acd-controls-family-renamed.test.mjs` | pending: lands with 228/05 | Pending. Add a descriptor routed under `work loops`, and record the failing message. |
