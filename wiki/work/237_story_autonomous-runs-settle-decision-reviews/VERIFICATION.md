---
doc: verification
---
# 237 · An autonomous run revises challenged decisions itself — verification

## Fitness functions

Opened at refine (2026-12-15) so the declared control has a row. Build fills the result and the red
probe when the control lands.

| id | enforced by | result | red probe |
|---|---|---|---|
| FF-23701 | `test/arch/loop/acd-loop-ask-single-home.test.mjs` | green at build (2026-12-15) | Turning the autonomous answer into `{ action: "keep", reason: "auto", …, by: "run" }` in the coordinator fails it: "The input did not match the regular expression /action:\s*"return"/u". Restored, it passes. |

## Build red probes

Recorded at build, 2026-12-15, each by changing the code, running the named cases and restoring it.

| change made | cases that went red |
|---|---|
| the coordinator never makes the autonomous return | task00 E1 and E5, task01 E2, E3, E6 and both outline rows |
| the attempt count does not carry across an autonomous return (D2) | task01 E3, E6 and both outline rows |
| a revising refine counts against refine's cycle cap (D6) | task01 E2 |
| the loop records no start (D4) | task02 E9, E10, the no-second-start case and every outline row, E9 with the m230/F-48 refusal "03 has no start to resume" |
| a parked run reads as live (D7) | task02 E11, refused `resume-running` |
| a resumed loop's review is launched by the resume verb's coordinator, not the loop (review fix, D1 "started or resumed") | task00 D1 resumed case: the new review's finding was parked instead of returned |

## Verification evidence

- **@executable, tasks 00, 01 and 03 and task 02's other rows: green.** 27 story cases, run at build on 2026-12-15 and again in the 165-suite run (`aof test`, tree 39e1a06) and its fix round (tree 3065add). Neither run had a red in a 237 case. Cases: `237 task0N …` in `test/loop/review-stays-cold.test.mjs` (`autonomousDecisionTests`), `237 …` in `test/loop/plan/work-stop-resume.test.mjs`, the task 03 reader row in `packages/work/test/work-questions.suite.mjs`, and FF-23701 in `test/arch/loop/acd-loop-ask-single-home.test.mjs`. verifies → tasks/00–03.
- **@manual, task 00 (a live autonomous start reaches build): not run at verify.** The in-process E1 case drives the real loop body, coordinator and run store with scripted sessions, and reaches build after a returned and revised decision. verifies → tasks/00 @manual (in part; see F1).

## Findings

| id | observed | type | severity | triage | routed-to | status |
|---|---|---|---|---|---|---|
| F1 | The task 00 @manual live run (a real `aof work start --autonomous` in a throwaway project) was not performed at verify | gap | non-blocker | defer | backlog: run it on the next real autonomous start | open |
| F2 | Task 02's outline row `--level L1 \| level L1` is unbuilt: L1 is the read-only report level, never halts before a phase run and writes no start record, so there is nothing to resume | contract-defect | non-blocker | defer | refine: drop or restate the row | open |

## Accept decision

Accepted 2026-12-15. `aof work validate 237` passes, both declared controls resolve and are green, and no blocker finding is open. F1 and F2 stay open as non-blockers. The operator chose acceptance without rework.
