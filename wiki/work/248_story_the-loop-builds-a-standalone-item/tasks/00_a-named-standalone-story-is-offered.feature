@cli @work
Feature: A scope that names a standalone story is offered it
  In order that a story with no milestone can be worked like any other item
  next must offer it when the scope names it, and say done only when it is

  Rule: R1 · A scope that names a standalone story is offered it until it is complete

    @executable
    Scenario Outline: E1 · the story is offered at <status>, by number or by range
      Given standalone story 04 at <status>
      When next is asked for 04, and for 03-05
      Then both offer 04 as ready, at <status>

      Examples:
        | status      |
        | not-started |
        | in-progress |
        | in-review   |

    @executable
    Scenario: E2 · a done standalone story leaves nothing to do
      Given standalone story 04 at done
      When next is asked for 04
      Then the answer is done

    @executable
    Scenario: E3 · a walk that ends at review counts a story in review as complete
      Given standalone story 04 at in-review
      When next is asked for 04 through review
      Then the answer is done

  Rule: R2 · It obeys the rules every other item obeys

    @executable
    Scenario: E4 · an unfinished dependency blocks it
      Given standalone story 04 that depends on unfinished milestone 03
      When next is asked for 04
      Then the answer is blocked, waiting on 03

    @executable
    Scenario Outline: E5 · another node's work is passed over
      Given standalone story 04 is <held>, beside standalone story 05 that is free
      When next is asked for 04-05
      Then <answer>

      Examples:
        | held                      | answer                                      |
        | being worked elsewhere    | it is not offered, and is reported skipped  |
        | routed to another node    | it is not offered, and is reported skipped  |
        | held by a node gone stale | it is offered as reclaimable, naming the node |

  Rule: R3 · A scope that does not name it is answered as before

    @executable
    Scenario Outline: E6 · <scope> never offers the standalone story
      Given standalone story 04 at not-started, beside milestone 03 with story 03/01 ready
      When next is asked with <scope>
      Then only 03/01 is offered

      Examples:
        | scope                    |
        | no scope                 |
        | the milestone 03         |
        | the story span 03/01-02  |
