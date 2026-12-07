@cli @work @board @work-stream
Feature: publish-stream behaves the same over the recorded Linear and Azure boards
  Rule: R3 · publish-stream behaves the same on the recorded Linear and Azure boards
    @executable
    Scenario Outline: E5 · Preview, interruption, resume and repeat on each recorded board
      Given the seed stream in a subject project selecting the <board> board, with nothing published
      When "aof work publish-stream --dry-run" runs
      Then it lists every live and backlog item and the recorded board receives reads only
      When "aof work publish-stream" is interrupted after its third create and run again
      Then the recorded board holds exactly one item for each live and backlog item
      When "aof work publish-stream" runs a third time
      Then no create reaches the recorded board

      Examples:
        | board  |
        | Linear |
        | Azure  |

    @executable
    Scenario Outline: E6 · A story that depends on a milestone is published per board
      Given the seed with a story given a dependency on a milestone, selecting the <board> board
      When "aof work publish-stream" runs
      Then <answer>

      Examples:
        | board  | answer                                                                                   |
        | Linear | the story is published without that dependency, and the result lists it as left off   |
        | Azure  | the story is published with that dependency                                             |

    @executable
    Scenario: After migration the work verbs and the poll work over the migrated items
      Given the seed was published to the recorded Linear board by "aof work publish-stream"
      When "aof work status" moves a migrated story and the board poll runs
      Then the story's issue holds the new state, its revision is acknowledged, and no stop is recorded
