@cli @work @work-stream
Feature: Carry the operator's choices through a revised review

  Rule: R3 · Only returned choices go back to refine
    @executable
    Scenario: E7 · Keeping every choice clears the pause without a second review
      Given revision A has two findings about a temporary bridge and its retirement
      When I keep both with the reasons "migration in May" and "removal tracked in June"
      Then A is cleared as operator-retained and the original findings and both reasons are visible
      And the decision text is unchanged and no clean report is manufactured
      And resuming authorises the remaining work once without another review

    @executable
    Scenario: E8 · A mixed response waits for the last answer and revises only the returned decision
      Given r7 reports F1 on D2 and F2 on ADR-003 at revision A
      When I return D2 for revision
      Then no revision starts while F2 is unanswered
      When I keep ADR-003 because its interface is already public
      Then the revision request to refine names only D2 and preserves the reason for keeping ADR-003
      When refine supersedes D2 with D3 and leaves ADR-003 intact
      Then one fresh review examines revision B including D3
      And an unchanged finding on ADR-003 retains its answer even with a new report identifier
      And the history of both revisions remains available

    @executable
    Scenario: E9 · A new consequence requires a new answer
      Given I kept a finding about ADR-003 requiring a second registration
      When a revised review cites the same choice but now shows every client must share a key
      Then I am asked about the new consequence
      And the earlier answer remains historical and cannot clear this finding

    @executable
    Scenario Outline: A retained answer requires the same choice and finding
      Given D1 had a retained finding and a different decision was returned
      When the new review includes <change>
      Then the operator must answer the new finding before work continues
      And the reason against the original D1 remains on the original review

      Examples:
        | change                                             |
        | changed text under D1 with the original question    |
        | unchanged D1 with a different affected consumer     |
        | a different question reusing the old finding number |
        | a matching question about D3 instead of D1          |
