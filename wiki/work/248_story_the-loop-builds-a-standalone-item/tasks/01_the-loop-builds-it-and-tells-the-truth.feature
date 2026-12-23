@cli @work
Feature: The loop builds a standalone item, and its done is true
  In order that an unattended run can be trusted
  the loop must drive a standalone item to done itself, or halt naming what is not finished

  Rule: R1 · A standalone item is built and verified in the main checkout, whatever the concurrency setting

    @executable
    Scenario Outline: E1 · a standalone <type> runs its build and its verify under <concurrency>
      Given a standalone <type> that is ready to build
      When the loop runs on it with <concurrency> concurrency
      Then it is built, then verified, in the main checkout
      And no lane is opened
      And the loop reports done, and the item is done

      Examples:
        | type  | concurrency  |
        | story | sequential   |
        | story | refine_first |
        | chore | refine_first |
        | spike | refine_first |

    @executable
    Scenario: E2 · a range builds milestone stories in lanes and the standalone story in the main checkout
      Given milestone 07 with two ready stories, and standalone story 09
      When the loop runs on 07-09 with refine_first concurrency
      Then the two stories of 07 are built in lanes, and 09 in the main checkout
      And every one of them is done

    @executable
    Scenario Outline: E6 · a dependency between a milestone and a standalone story is worked through in order
      Given milestone 07, a standalone story, and <dependent> depending on <first>
      When the loop runs on both with refine_first concurrency
      Then <first> is accepted before <dependent> is built
      And every one of them is done

      Examples:
        | first                         | dependent             |
        | milestone 07                  | the standalone story  |
        | the standalone story in review | milestone 07          |

    @executable
    Scenario: E7 · a milestone story handed back to its plan does not stop the standalone story
      Given milestone 07 whose story never reaches review and runs out of attempts, and standalone story 09
      When the loop runs on 07-09 with refine_first concurrency
      Then 09 is still built and done

  Rule: R2 · The loop never reports done over an unfinished item in its scope

    @executable
    Scenario: E3 · nothing left to offer, but an item in scope is not done
      Given next answers done for 09, and 09 is in-progress
      When the loop runs on 09
      Then it halts on scope-unfinished, naming 09 and its status
      And no repair session is started

    @executable
    Scenario: E4 · an item held at review for a joint sign-off is still reported as held, not as unfinished
      Given a run told to hold verify, and its story in review
      When the loop has nothing left to build
      Then it reports done, held at verify

  Rule: R3 · An unattended run on a real standalone story ends with the story accepted

    @manual
    Scenario: E5 · aof work start builds and accepts a small standalone story by itself
      Given a throwaway project holding one small standalone story, and an isolated AOF home
      When aof work start runs on it with --autonomous and nobody answers
      Then a build and a verify each run, and the story is done
      And the project's own test for the story passes
