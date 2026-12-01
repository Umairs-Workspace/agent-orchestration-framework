@executable @cli @work @work-stream
Feature: The loop ends once, and a resume picks up what still waits

  WHY. The operator comes back to one list of what is waiting for them, not a loop halted at the
  first (ADR-006 §3, §5). No new stop: a parked question ends the loop on `session-needs-input`,
  which an answer and a `--resume` move on; parked `@uat` items alone end it on `uat-gate`. A
  resume re-offers what still waits (ADR-006 §4).

  Rule: R2 · The loop ends once, naming every item waiting for a person

    Scenario: E4 · two parked @uat items, one stop
      Given an autonomous loop over range 7 that parked 7/1 and 7/3 for @uat and finished everything else
      When the walk has nothing left to drive
      Then the loop ends on `uat-gate`
      And the stop's details list 7/1 and 7/3, each with its item type and @uat count, and say human sign-off is required

    Scenario: E5 · an item blocked only by a parked one is named under the stop
      Given an autonomous loop over range 7-9 that parked uat session 8, where 9 depends on 8
      When the walk has nothing left to drive
      Then the loop ends on `uat-gate`, naming 8, and naming 9 as waiting on 8
      And no `dependency-blocked` stop is reported

    Scenario Outline: which stop ends the walk
      Given an autonomous loop whose walk ended with <parked>
      When the end stop is reported
      Then it is <stop>, with <details>

      Examples:
        | parked                                         | stop                    | details                                            |
        | one parked @uat item                           | `uat-gate`              | the parked item                                    |
        | one parked question                            | `session-needs-input`   | the parked question                                |
        | one parked question and one parked @uat item   | `session-needs-input`   | the parked question, and the @uat item beside it   |
        | a cap-exhausted member and a parked @uat item  | `cap-exhausted`         | its own details, and the @uat item beside them     |
        | nothing parked                                 | the stop it ends on today | the details it carries today                     |

  Rule: R4 · A resume re-offers what is still waiting

    Scenario: E6 · a resume before the sign-off parks the item again
      Given an autonomous loop over range 7 that ended on `uat-gate` naming 7/1
      When `aof work loop 7 --resume` runs before 7/1 is signed off
      Then 7/1 is set aside again and the loop ends on the same stop

    Scenario: E9 · a resume after the answer resumes the session
      Given an autonomous loop over range 7 that ended on `session-needs-input` naming 7/2's question
      And the operator has answered it
      When `aof work loop 7 --resume` runs
      Then 7/2's session is resumed with the answer typed, on the same run
      And its build goes on
