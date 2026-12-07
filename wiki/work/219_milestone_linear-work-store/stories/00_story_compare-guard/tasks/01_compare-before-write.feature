@cli @work @board
Feature: A compare board is read before every write to a linked item
  Rule: R2 · On a compare board, AOF reads a linked item before it writes, and a moved revision is handled as a refusal
    @executable
    Scenario: E5 · A tracked change seen before the write stops the workflow and nothing is written
      Given a compare board on which 17/02 is linked to L-411 acknowledged at revision 6
      And a teammate retitles L-411 at revision 7
      When the operator moves 17/02 to in-review
      Then AOF reads L-411 at revision 7 and sends no write
      And a stop is recorded naming 17/02, L-411 and revision 7
      And the command fails with work-board-conflict and the local status of 17/02 is unchanged

    @executable
    Scenario: E6 · An untracked change is acknowledged and the write goes ahead once
      Given a compare board on which 17/02 is linked to L-411 acknowledged at revision 6
      And a teammate comments on L-411 at revision 7 and changes nothing AOF tracks
      When the operator moves 17/02 to in-review
      Then AOF acknowledges revision 7, reads L-411 again and sends one write carrying no expected revision
      And the readback shows in-review, the new revision is acknowledged and the local status is in-review

    @executable
    Scenario: E7 · A write is acknowledged only when its readback matches
      Given a compare board on which 17/02 is linked to L-411 acknowledged at revision 6
      When AOF's in-review write is applied and the readback shows a title other than AOF's
      Then nothing is acknowledged
      And the command fails with work-board-values-unverified and the local status of 17/02 is unchanged

    @executable
    Scenario Outline: What the read before the write finds decides the write
      Given a compare board on which 17/02 is linked to L-411 acknowledged at revision 6
      When AOF reads L-411 before moving 17/02 to in-review and finds <found>
      Then AOF <action>

      Examples:
        | found                                            | action                                                        |
        | revision 6                                       | writes once and acknowledges the verified readback            |
        | revision 7 with a new title                      | writes nothing and records a stop at revision 7               |
        | revision 7 with only a comment                   | acknowledges 7, reads again and writes once                   |
        | revision 7 with only a comment, then 8 on the second read | writes nothing more and reports the change pending after its one retry |
        | no answer from the board                         | writes nothing and reports work-board-readback-pending        |
        | the item deleted                                 | writes nothing and records a stop naming L-411 as deleted     |

    @executable
    Scenario: A create on a compare board is still found again by its correlation key
      Given a compare board and an unlinked local draft 18 whose create was sent but whose reply was lost
      When publication of 18 is retried
      Then AOF finds the board item by 18's correlation key and links it
      And the board holds exactly one item for 18

    @executable
    Scenario: Resync on a compare board reads, writes without an expected revision and verifies
      Given a compare board with a stop recorded for 17/02 at revision 7 of L-411
      When the operator runs "aof work resync-board 17/02"
      Then AOF reads L-411, writes AOF's tracked values carrying no expected revision and reads L-411 back
      And the stop is cleared only when the readback shows AOF's values at a revision later than the one it read

    @executable
    Scenario: The read before the write happens inside the journal's write claim
      Given a compare board and a status change for 17/02 holding the journal's write claim
      When the board poll runs during that status change
      Then the poll reads the board without the claim and classifies only after the status change has released it
