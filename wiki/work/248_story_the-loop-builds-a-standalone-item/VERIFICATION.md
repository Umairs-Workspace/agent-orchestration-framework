---
doc: verification
---
# 248 · The loop builds a standalone item, and never says done while an item in its scope is not — verification

## Build red probes

The cases were written first and run on the unchanged code. A standalone story answered "loop done" with nothing built, and a standalone chore under `refine_first` halted on `lane-open-failed`. Both pass with the change.

## Verification evidence

- **@executable, task 00: green**, 2026-12-23, in a clean Linux container on the final code: `packages/work/test/work-next.suite.mjs`, 34 of 34. verifies → tasks/00.
- **@executable, task 01 (E1 to E4, E6, E7): green**, same run: `test/loop/plan/loop-standalone-item.test.mjs`, 13 of 13, and `packages/work-loop/test/work-loop-stop-set.suite.mjs`, 10 of 10. verifies → tasks/01.
- **@manual, task 01 E5: pass**, 2026-12-23, on this MacBook. `aof work start 01 --autonomous --model sonnet --thinking low` ran in a throwaway project with an isolated AOF home, trusted beforehand with `aof work auto-approve --trust`. Nobody answered anything. A build and a verify ran, the story reached `done` in 4 minutes, and the project's 4 tests passed. verifies → tasks/01 E5.
- **Regression:** the 309 test units that cover the loop, `next`, sessions and the architecture rules ran on the final code: 4,116 cases, 14 failing. All 14 fail the same way on a clean copy of `e81e9fa0`; see F3.
- **Independent review:** a read-only judge found a halt in mixed ranges, a set-aside story that starved a standalone item, stale test pins and a missing unattended-run test. All were fixed, with a case for each behaviour.

## Contract changes during the build

E6 and E7 were added and E5 was reworded after the independent review. E1 to E4 kept their meaning. The feature's tag was corrected to one the project declares.

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F1 | Without folder trust, the first attempt at E5 halted on `assess-failed`: Claude was waiting at its "trust this folder" question | gap | non-blocker | the opt-in exists: `aof work auto-approve --trust` | the VM runner's setup | open |
| F2 | `aof work start` exits 0 when it halts, so a caller must read the item's status | gap | non-blocker | existing design; recorded in OUTCOME.md | the VM runner | open |
| F3 | 16 cases in 14 suites are red on the branch before this story (14 in the regression, 2 in `test/command/application-assembly.test.mjs`) | defect | non-blocker | not caused here | the operator | open |

## Accept decision

Accepted 2026-12-23. Every scenario has evidence, `aof work validate 248` passes and no blocker finding is open. The contract check measured from `aca09042`, the commit that first recorded the story, after it was built; so it does not cover the changes listed above.
