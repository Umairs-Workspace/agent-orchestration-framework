@executable @cli @work @work-stream
Feature: A `@uat` parks only its own item under the flag

  WHY. "A `uat-gate` parks the item that owns the `@uat` and leaves its siblings going. Today it
  halts the whole loop" (SPEC). The engine's decision is unchanged; under an autonomous declaration
  the shell sets the item aside in the walk's `setAside` and takes the next tick (ADR-006 §1, §2).

  Rule: R1 · Under --autonomous a @uat parks only its own item and the loop goes on; without it, the loop halts as today

    Scenario: E1 · without the flag the loop halts at the first @uat
      Given range 7 whose story 7/1 holds 2 @uat scenarios and whose stories 7/2 and 7/3 are ready
      When `aof work loop 7` drives 7/1 through a verify that passes
      Then the loop halts on `uat-gate` at 7/1
      And 7/2 and 7/3 are not driven

    Scenario: E2 · with the flag the @uat story is set aside and the rest is driven
      Given the same range
      When `aof work loop 7 --autonomous` drives 7/1 through a verify that passes
      Then 7/1 is set aside, its status still in-review
      And the loop narrates one line saying 7/1 waits for a human sign-off of 2 @uat scenarios
      And 7/2 and 7/3 are driven

    Scenario: E3 · a uat session is set aside and an independent item after it is driven
      Given range 7-9 where 8 is a uat session and 9 does not depend on 8
      When `aof work loop 7-9 --autonomous` reaches 8
      Then 8 is set aside and 9 is driven

    Scenario Outline: the park is reached from every place a uat-gate is decided
      Given an autonomous loop under concurrency "<concurrency>"
      When a uat-gate is decided <where>
      Then the item is set aside and the next tick is taken

      Examples:
        | concurrency  | where                                              |
        | sequential   | for a `uat` item offered by `work:next`            |
        | sequential   | after a story's verify passes with @uat tasks      |
        | refine_first | after a lane story's verify passes with @uat tasks |

    Scenario: a park writes nothing
      Given an autonomous loop that parked 7/1
      When 7/1's folder and run records are read
      Then the park added no status move, no record and no file

    Scenario: the engine's decisions are unchanged
      When the engine decides for a `uat` item and for a verified story with @uat tasks
      Then it answers the `uat-gate` halt it answers today, autonomous or not
      And `LOOP_STOPS` and `OPERATOR_STOPS` are unchanged
