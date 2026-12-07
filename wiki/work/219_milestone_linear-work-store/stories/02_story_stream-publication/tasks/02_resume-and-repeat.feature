@cli @work @board @work-stream
Feature: An interrupted or repeated run publishes each item exactly once
  Rule: R3 · An interrupted or repeated run publishes each item exactly once
    @executable
    Scenario: E7 · A run interrupted after a create resumes from the journal
      Given "aof work publish-stream" stopped after 17/00's create was sent and before its reply was saved
      When the operator runs "aof work publish-stream" again
      Then 17/00 is found by its correlation key and linked, and the run goes on with 17/01
      And the board holds exactly one item for each published ref

    @executable
    Scenario: E8 · A repeated complete run creates nothing
      Given "aof work publish-stream" completed and every item is linked and verified
      When the operator runs it again
      Then every item is verified, no create is sent, and the result reports nothing published anew

    @executable
    Scenario: E9 · A recorded stop halts the run at that item
      Given a stop is recorded for 17 after a teammate retitled it between runs
      When the operator runs "aof work publish-stream"
      Then the run stops at 17 with work-board-conflict naming "aof work resync-board 17"
      And none of the items after 17 is published

    @executable
    Scenario Outline: The run stops at the first item it cannot verify, and the next run resumes there
      Given the run reaches 17/00 and <event>
      When the operator runs "aof work publish-stream" again after <recovery>
      Then 17/00 is <outcome> and the items after it are then published

      Examples:
        | event                                            | recovery                          | outcome   |
        | the board answers nothing to the create          | the board answers again           | linked    |
        | the readback shows a different title             | the board's title is corrected    | verified  |
        | the board refuses the create as unauthorised     | the sign-in is restored           | created   |

    @executable
    Scenario: Publication runs inside the journal's write claim
      Given "aof work publish-stream" is running
      When a status change for 16 is requested at the same moment
      Then one of them is refused with work-board-busy and nothing is written twice

    @executable
    Scenario: Only the publication journal writes to a board
      When the journal-writes arch test scans the source tree
      Then it finds applyChanges called only in board-publication.mjs and board-conflicts.mjs, besides the store interface's own forwarding in board-store.mjs, board-definition.mjs and work-item-store.mjs
      And a planted applyChanges call in a command module fails it, naming the caller
