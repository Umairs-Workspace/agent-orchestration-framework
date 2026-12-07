@cli @work @board @work-stream
Feature: Backlog items publish without a rank, and promoting one updates its board item
  Rule: R4 · Backlog items publish without a rank, and promoting one updates its board item
    @executable
    Scenario: E10 · Promoting a published backlog item updates the same board item
      Given backlog item dark-mode was published with backlog membership and no rank
      When the operator runs "aof work promote dark-mode" and it becomes 20
      Then dark-mode's board item, with the same ID, is verified with ref 20, active membership and rank 20

    @executable
    Scenario: E11 · Promoting into the middle of the stream updates every moved item
      Given dark-mode, 17, 17/00, 17/01 and 18 are published
      When the operator runs "aof work promote dark-mode --at 17"
      Then dark-mode becomes 17, and the items that were 17, 17/00, 17/01 and 18 become 18, 18/00, 18/01 and 19
      And every one of their board items is verified with its new ref and rank

    @executable
    Scenario Outline: Promotion coordinates with the board only for a linked item
      Given backlog item dark-mode <state>
      When the operator runs "aof work promote dark-mode"
      Then <answer>

      Examples:
        | state                                    | answer                                                                     |
        | was never published                      | it is promoted locally and no board write is sent                         |
        | is published and acknowledged            | it is promoted and its board item is verified with its new ref and rank   |
        | is published and has a stop recorded     | the promotion is refused with work-board-conflict and nothing moves       |
        | is published and its board update fails  | it is promoted locally and the answer names work-board-placement-pending  |

    @executable
    Scenario: A promoted item's board update is recovered by the next placement or resync
      Given dark-mode was promoted to 20 and its board update is pending
      When the operator runs "aof work publish-stream"
      Then 20's board item is verified with ref 20, active membership and rank 20, and no second item is created
