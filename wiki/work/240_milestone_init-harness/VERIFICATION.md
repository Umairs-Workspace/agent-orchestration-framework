---
doc: verification
---
# 240 · Verification

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-24001 | `test/arch/command/acd-harness-boundaries.test.mjs` | Passed | Removing the unowned update refusal in memory triggered “must refuse an unowned command”. |
| FF-24002 | `test/arch/command/acd-harness-boundaries.test.mjs` | pending | pending |

## 240/01 · Project setup

On 17 December 2026 AOF ran 17 named suites with 198 passing cases. The work-init suite exercises the public command with isolated runtime homes. Its command, project and refusal cases cover E1, E2 and E4, and E3 including a linked output, a different command and an external work directory. The registered boundary control also invokes the command through the application.

Inline self-review checked the paths and installer delegation against ADR-001. The local validation and loop controls had no errors. The checkout lacked Graphify and the optional diagram generator. No account files or real conversations were required.

Independent security review reproduced a config write on a rerun with an external work path. The corrected implementation checks containment before either branch. Both preview and write now refuse the same fixture without changing lock or config. All 38 cases in the focused recheck passed. Codex returned clean on run 20261217T183502323Z-0003.

## User sign-off

Pending the operator's own project trial.
