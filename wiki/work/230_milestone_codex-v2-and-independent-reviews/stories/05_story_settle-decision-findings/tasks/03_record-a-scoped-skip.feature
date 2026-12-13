@cli @work @validate
Feature: Record a deliberate exception without granting reviewer authority

  Rule: R4 · Only the operator can skip one outstanding revision with a reason
    @executable
    Scenario: E10 · A reasoned exception closes only this revision's remaining questions
      Given revision A on 7 has one retained answer and one parked question
      And standalone 8 has a waiting question
      When the operator runs 'aof work drive decision-review 7 --skip-decision-review "migration agreed until May"'
      Then 7 records the reason against A as skipped and closes its parked question
      And the prior answer, report and question history remain visible and 8 is unchanged
      And no clean verdict, reviewer launch or build results from the command
      And the exception does not cover a later edit to A

    @executable
    Scenario: E11 · A concurrent revision change cancels the exception
      Given the operator requests a skip of revision A on 7 for "temporary bridge"
      When revision B replaces A before the exception is saved
      Then the operator sees that the decisions changed and must check the current revision
      And neither A nor B receives a skip

    @executable
    Scenario Outline: Invalid exceptions leave questions and review history intact
      Given the operator can inspect review history for 7
      When <request> attempts to grant an exception
      Then no skip is recorded and no pending question closes
      And no review attempt is spent to process the exception

      Examples:
        | request                                        |
        | the operator with an empty reason              |
        | the operator with a whitespace-only reason     |
        | the operator naming the range 7-8              |
        | the operator naming child 7/02 instead of 7    |
        | the operator with no outstanding requirement   |
        | an automatically generated drive directive     |
        | an automated retry carrying a skip flag        |
        | a reviewer report offering a reason            |
        | a generic plan skip                            |
