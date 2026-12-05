@cli @work @board @work-stream
Feature: The dry run previews the whole stream's publication and writes nothing
  Rule: R1 · The dry run lists every create, link and verify in publication order, and writes nothing
    @executable
    Scenario: E1 · Every live and backlog item is listed in publication order with its relations
      Given a board workspace whose stream holds milestone 16, milestone 17 with stories 17/00 and 17/01, and chore 18
      And 17/01 depends on 17/00, 18 depends on 17, and backlog item dark-mode is not published
      When the operator runs "aof work publish-stream --dry-run"
      Then it lists 16, 17, 17/00, 17/01, 18 and dark-mode in that order, each as a create
      And it shows 17/01 with parent 17 and dependency 17/00
      And the board receives reads only and the publication journal is unchanged

    @executable
    Scenario: E2 · An item published at its refinement close is listed as a verify
      Given milestone 17 was published at its refinement close as board item 410
      When the operator runs "aof work publish-stream --dry-run"
      Then it lists 17 as a verify of board item 410 and 17/00 as a create

    @executable
    Scenario: E3 · A dependency is published before its dependent, whatever the stream order
      Given milestone 16 depends on milestone 19
      When the operator runs "aof work publish-stream --dry-run"
      Then 19 is listed before 16 and every other item keeps its stream order

    @executable
    Scenario Outline: Each item's planned action follows what the journal and the board already hold
      Given item 17 <state>
      When the operator runs "aof work publish-stream --dry-run"
      Then 17 is listed as <action>

      Examples:
        | state                                                                    | action                     |
        | has no board key and no board item                                       | a create                   |
        | has a board key, and the board holds an item with that key the journal has no ID for | a link to that item |
        | is linked and acknowledged                                               | a verify of its board item |
        | is linked and has a stop recorded                                        | blocked by the stop        |

    @executable
    Scenario Outline: Order puts parents and dependencies first, then the stream, then the backlog
      Given a stream holding <items>
      When the operator runs "aof work publish-stream --dry-run"
      Then the listed order is <order>

      Examples:
        | items                                                     | order                   |
        | 16, 17, 17/00                                             | 16, 17, 17/00           |
        | 16 depending on 17, 17                                    | 17, 16                  |
        | 17/01 depending on 17/00, 17/00, 17                       | 17, 17/00, 17/01        |
        | backlog dark-mode, 16                                     | 16, dark-mode           |
        | 16 depending on 17, 17 depending on 16                    | refused, naming the cycle 16 and 17 |

    @executable
    Scenario Outline: The verb answers in every store mode
      When the operator runs "aof work publish-stream <flags>" in <mode>
      Then it answers <answer>

      Examples:
        | flags     | mode            | answer                                   |
        | --dry-run | local file mode | a skip for local file mode, writing nothing |
        |           | local file mode | a skip for local file mode, writing nothing |
        | --json    | board mode      | one JSON row per item with its action and outcome |
