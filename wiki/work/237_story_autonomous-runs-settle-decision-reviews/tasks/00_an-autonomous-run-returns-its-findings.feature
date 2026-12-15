@cli @work @work-stream @finding-F-49
Feature: An autonomous loop returns decision findings to refine without the operator
  In order to let an autonomous run continue past a decision review
  the loop must return each fresh finding to refine and keep every risk-accepting answer with the operator (D1)

  Background:
    Given milestone 406 has decision review on with 3 attempts and decisions D3 and ADR-002

  Rule: R1 · An autonomous loop returns each decision finding to refine and re-reviews within its attempts

    @executable
    Scenario: E1 · two findings are returned, revised and re-reviewed without the operator
      Given `aof work start 406 --autonomous` is running
      When review r1 reports F1 on D3 and F2 on ADR-002
      Then both findings are recorded as `return` answers that name the loop's run, not the operator
      And no question is parked and `aof work questions` lists nothing for 406
      And the next refine drive revises only ADR-002 and D3 and its brief carries F1 and F2
      When refine supersedes D3 and ADR-002 and review r2 is clean
      Then the loop drives build on 406 with no operator input

    @executable
    Scenario Outline: E4 · a loop session cannot keep or skip a finding
      Given F1 on D3 is parked for the operator on 406
      When a session whose environment carries <variable> runs <command>
      Then it is refused with <code>
      And F1 stays parked and nothing is recorded as kept or skipped

      Examples:
        | variable             | command                                                                 | code                     |
        | AOF_LOOP_RUN_ID      | aof work answer 406 "<token> keep migration in May"                     | decision-answer-operator |
        | AOF_RUN_ID           | aof work answer 406 "<token> keep migration in May"                     | decision-answer-operator |
        | AOF_LOOP_RESULT_FILE | aof work drive decision-review 406 --skip-decision-review "agreed"      | decision-review-invalid  |
        | AOF_RUN_ID           | aof work drive decision-review 406 --skip-decision-review "agreed"      | decision-review-invalid  |

    @executable
    Scenario: E5 · a question already parked stays the operator's when an autonomous loop resumes
      Given an autonomous loop on 406 halted with F4 on D4 parked for the operator
      When `aof work resume 406` runs
      Then F4 is not answered by the run
      And the loop halts on F4 again with its answer commands

  Rule: R2 · Without `--autonomous` the operator still disposes of every finding

    @executable
    Scenario: E7 · a loop without the flag parks the finding and halts
      When `aof work start 406` runs and review r1 reports F1 on D3
      Then F1 is parked for the operator and the loop halts `decision-review-missing`
      And no `return` answer is recorded for F1

    @executable
    Scenario: E8 · an interactive autonomous refine still stops at an outstanding review
      Given review r1 reported F1 on D3 and F1 is parked for the operator
      When `aof work drive decision-review 406 --checkpoint 406 --autonomous` runs for an interactive `aof:refine 406 --autonomous`
      Then it answers `waiting` with F1's answer commands
      And no `return` answer is recorded for F1

  @manual
  Scenario: A live autonomous start reaches build after its decision review returns findings
    Given a throwaway project, with `AOF_GLOBAL_HOME` set to a fresh temporary directory and no daemon on ports 4181 to 4183
    And a milestone whose DECISIONS.md holds one decision a reviewer will challenge, with decision review on
    When `aof work start <milestone> --autonomous` runs to its end with no operator input
    Then the run records show a review with findings, `return` answers naming the loop's run, a superseding refine, a later review and a build run
    And VERIFICATION.md records the run ids and the halt or done line the loop printed
