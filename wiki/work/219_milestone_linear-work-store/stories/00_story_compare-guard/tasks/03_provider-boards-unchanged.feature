@cli @work @board
Feature: Provider-guarded boards behave as before and messages name no provider
  Rule: R4 · A board that refuses stale writes itself behaves as before, and messages name no provider
    @executable
    Scenario: E11 · An Azure status change sends one guarded write and no read before it
      Given the Azure board on which 17/02 is linked to board item 411 acknowledged at revision 6
      When the operator moves 17/02 to in-review
      Then the board receives one write carrying expected revision 6 and no read of 411 precedes it
      And the readback at revision 7 is acknowledged

    @executable
    Scenario: E12 · A deleted item's message names the board, not a provider
      Given a compare board on which 17/02 is linked to L-411 and L-411 has been deleted
      When the operator moves 17/02 to in-review
      Then the command fails with work-board-conflict
      And the message says L-411 was deleted on the board and to restore it there before running "aof work resync-board 17/02"
      And the message does not mention a recycle bin

    @executable
    Scenario Outline: Each door names the deleted item the same way
      Given L-411 linked to 17/02 was deleted on a <guard> board
      When <door> meets the stop
      Then the message names the board and "aof work resync-board 17/02", and no recycle bin

      Examples:
        | guard    | door                                 |
        | compare  | a status change for 17/02            |
        | provider | a status change for 17/02            |
        | compare  | "aof work resync-board 17/02"        |
        | provider | a reindex that moves 17/02           |
