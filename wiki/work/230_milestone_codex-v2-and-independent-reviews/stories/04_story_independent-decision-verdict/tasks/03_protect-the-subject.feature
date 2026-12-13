@cli @work @validate
Feature: Detect changes to the subject of a review

  Rule: R4 · The reviewed material must remain intact and the verdict must still be current
    @executable
    Scenario: E9 · Changing a decision under the work directory invalidates a clean report
      Given r7 started with ADR-003 in milestone 7's architecture at revision A
      When the reviewer edits that ADR and submits an otherwise valid clean report for A
      Then r7 is incomplete and the changed document is identified
      And no current verdict remains for the edited decisions

    @executable
    Scenario: E10 · An edit after completion prevents reuse
      Given r8 has a checked clean verdict covering only D1
      When D2 is added before the verdict is consumed
      Then the old result remains on r8 for its original revision
      And the reader reports that the new decisions still need review

    @executable
    Scenario Outline: Only the report and expected runtime bookkeeping may change
      Given an otherwise valid review of an unchanged owner
      When the final comparison sees <change> during review
      Then the review result is <outcome>

      Examples:
        | change                                      | outcome    |
        | exact report and driver-owned runtime writes | checked    |
        | deletion of the decision register            | incomplete |
        | an edit to the owner's scope                 | incomplete |
        | a new task feature under the work directory  | incomplete |
        | an edit to an existing contract              | incomplete |
        | a source file edit                           | incomplete |
        | removal of managed configuration             | incomplete |
        | a second file next to the handoff            | incomplete |
        | a change to a sibling's run record           | incomplete |
