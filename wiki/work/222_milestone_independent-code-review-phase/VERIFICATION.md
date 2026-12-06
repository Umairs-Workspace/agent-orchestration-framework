---
doc: verification
---
# Independent review verification

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-22201 | `test/arch/session/acd-runtime-choice-owner.test.mjs` | Pending implementation in 00 | Planned mutation: resolve the review model independently inside the loop. Record the failing assertion and clean rerun. |
| FF-22202 | `test/arch/loop/acd-loop-cap-single-home.test.mjs` | Pending implementation in 02 | Planned mutation: introduce a private review-round ceiling in the new dispatch path. Record the failing assertion and clean rerun. |

## Live acceptance

Story 02 owns two upgraded-project runs, one with a Claude reviewer and one with a Codex reviewer. Record each maker/reviewer identity, effective model, seeded finding, fix, delta pass and status history. Both await implementation.
