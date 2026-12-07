@cli @work @board @adapter
Feature: The change feed reports every tracked change since its cursor, and who made it
  Rule: R4 · The change feed reports every tracked change since its cursor, and who made it
    @executable
    Scenario: E13 · A teammate's change is marked foreign and the overlap is never reported twice
      Given the feed's cursor is 2026-12-04T10:00:00Z
      And a teammate changes 17/02's state at 10:00:30Z and the app retitles 17/03 at 10:01:00Z
      When the feed is read from the cursor
      Then it reports both changes, marks only the teammate's foreign, and moves the cursor to 10:01:00Z
      When the feed is read again from 10:01:00Z with no new changes
      Then it reports neither change again

    @executable
    Scenario: E14 · A trashed issue is reported deleted
      Given issue 17/02 is linked
      When a teammate moves it to the trash and the feed is read
      Then the feed reports 17/02's issue as deleted

    @executable
    Scenario Outline: What the feed reports for each kind of change
      Given the feed's cursor is 10:00:00Z
      When <change> at 10:00:30Z
      Then the feed reports <report>

      Examples:
        | change                                             | report                                       |
        | a teammate retitles issue 17/02                    | 17/02's issue, foreign                       |
        | the app moves issue 17/02 to In Review             | 17/02's issue, not foreign                   |
        | a teammate adds a blocks relation to issue 17/02   | 17/02's issue, foreign                       |
        | a teammate archives project 17                     | project 17, deleted                          |
        | a teammate changes project 18's status             | project 18, foreign only if A5 shows an actor |
        | a teammate edits an issue in another team          | nothing                                      |

    @executable
    Scenario: A cursor the adapter cannot read is reported as lost coverage
      Given a saved cursor that is not a timestamp this adapter wrote
      When the feed is read from it
      Then the adapter answers coverage false, so AOF compares every linked item
