@cli @work @memory
Feature: Preserve the owner of each lesson

  Rule: R2 · Historical lessons and promotions retain their owners
    @executable
    Scenario: E4 · Equal local numbers remain distinguishable
      Given ACD 15 has retrospective R1 and spec 12 has outcome lesson R1
      When I inspect the lessons after a full rebuild
      Then 15/R1 cites its retrospective and 12/R1 cites its outcome
      And each retains its own classification and source line

    @executable
    Scenario: E5 · A promoted lesson still receives recurrence credit
      Given spec lesson 12/R1 has an approved promotion reference
      And a later lesson in 16 cites 12/R1 as a recurrence
      When I rebuild memory and inspect lesson accounting twice
      Then 12/R1 retains its promotion and a single recurrence from 16
      And the delivered capability is unchanged

    @executable
    Scenario: E6 · A capability name is not a lesson
      Given OUTCOME has a capability titled "R2 · Export" above Lessons
      When I recall lessons for the milestone
      Then the capability never appears as lesson R2

    @executable
    Scenario Outline: Lesson quality checks use the owning document
      Given an open <method> milestone with invalid lesson metadata in <document>
      When I validate the milestone
      Then the finding cites the affected lesson in <document>

      Examples:
        | method              | document         |
        | spec                | OUTCOME.md       |
        | acceptance-criteria | RETROSPECTIVE.md |
