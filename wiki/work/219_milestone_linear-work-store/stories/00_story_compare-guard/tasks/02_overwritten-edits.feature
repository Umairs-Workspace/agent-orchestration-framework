@cli @work @board
Feature: An edit AOF's own write overwrote stops the workflow at the next poll
  Rule: R3 · An edit AOF's own write overwrote is still caught by the next poll
    @executable
    Scenario: E8 · A teammate's edit inside the write window is latched although the values match
      Given a compare board on which AOF read L-411 at revision 6 before moving 17/02 to in-review
      And a teammate moved L-411 to Done at revision 7 before AOF's write landed at revision 8
      And AOF's readback at revision 8 was verified and acknowledged
      When the next poll reports revision 7 of L-411 as made by another identity
      Then a stop is recorded naming 17/02, L-411 and revision 7
      And a status change for 17/02 is refused with work-board-conflict

    @executable
    Scenario: E9 · AOF's own write seen in the feed is not a teammate's edit
      Given AOF's in-review write for 17/02 was acknowledged at revision 8 of L-411
      When the next poll reports revision 8 of L-411 as made by AOF's own identity
      Then no stop is recorded

    @executable
    Scenario: E10 · A teammate's later edit to the value AOF intends is acknowledged, as on Azure
      Given AOF's in-review write for 17/02 was acknowledged at revision 8 of L-411
      When a teammate sets L-411 to In Review at revision 9 and the poll reports it as another identity's change
      Then no stop is recorded and revision 9 becomes the acknowledged revision of L-411

    @executable
    Scenario Outline: Where a foreign change falls against AOF's last write decides the stop
      Given AOF read L-411 at revision 6 and its write was acknowledged at revision 8
      When the poll reports a change to L-411 at revision <revision> made by <actor>, and the board now shows <values>
      Then a stop is <recorded>

      Examples:
        | revision | actor            | values                     | recorded     |
        | 7        | another identity | AOF's values               | recorded     |
        | 7        | AOF              | AOF's values               | not recorded |
        | 9        | another identity | AOF's values               | not recorded |
        | 9        | another identity | a different title          | recorded     |
        | 9        | AOF              | a different title          | recorded     |
        | 6        | another identity | AOF's values               | not recorded |

    @executable
    Scenario: A foreign change on a provider-guarded board changes nothing
      Given the Azure board on which 17/02 is acknowledged at revision 8
      When the change feed marks revision 9 as foreign and the board shows AOF's values
      Then no stop is recorded and revision 9 becomes the acknowledged revision, as in 209/03

    @executable
    Scenario: An overwritten edit is still caught after a restart
      Given AOF's write for 17/02 was acknowledged at revision 8 after reading revision 6
      When the daemon restarts before the next poll and that poll reports revision 7 as another identity's change
      Then a stop is recorded naming 17/02 and revision 7
