@cli @work @board @work-stream
Feature: What the board cannot represent is reported before anything is written
  Rule: R2 · What the board cannot represent is reported before anything is written
    @executable
    Scenario: E4 · An unmapped type refuses the whole run before any write
      Given spike 18 is in the stream and the selected definition maps no spike type
      When the operator runs "aof work publish-stream --dry-run"
      Then 18 is reported as an unmapped type
      When the operator runs "aof work publish-stream"
      Then the run is refused with work-board-unrepresentable naming 18, and nothing is written to the board or the journal

    @executable
    Scenario: E5 · A dependency on an archived item is left off and listed
      Given milestone 17 depends on milestone 12, which is archived and so outside the published set
      When the operator runs "aof work publish-stream --dry-run"
      Then 17's dependency on 12 is reported as left off
      When the operator runs "aof work publish-stream"
      Then 17 is published without a relation to 12 and the result lists that dependency as left off
      And 17's local depends still names 12

    @executable
    Scenario: E6 · A dependency the board's own dry run refuses is left off and listed
      Given a selected definition whose dryRun answers that a story cannot depend on a milestone
      And story 17/01 depends on milestone 16
      When the operator runs "aof work publish-stream --dry-run"
      Then 17/01's dependency on 16 is reported as left off, naming the board's reason
      When the operator runs "aof work publish-stream"
      Then 17/01 is published without a relation to 16 and the result lists that dependency as left off

    @executable
    Scenario Outline: Each kind of gap is either refused or left off
      Given the stream holds <gap>
      When the operator runs "aof work publish-stream"
      Then the run <answer>

      Examples:
        | gap                                                            | answer                                                      |
        | a type the definition does not map                             | is refused before any write, naming the item               |
        | a status the definition does not map for its type              | is refused before any write, naming the item and status    |
        | a dependency on an archived item                               | publishes the item and lists the dependency as left off    |
        | a dependency on a ref nothing in the stream holds              | publishes the item and lists the dependency as left off    |
        | a relation the board's dryRun says it cannot carry             | publishes the item and lists the relation as left off      |
        | a definition with no dryRun and only mapped types and statuses | publishes every item                                       |

    @executable
    Scenario: A left-off dependency stays off when the item is next written
      Given 17 was published with its dependency on archived 12 left off
      When the operator moves 17 to in-review and later resyncs it
      Then neither write is refused for the missing dependency and neither adds a relation to 12
