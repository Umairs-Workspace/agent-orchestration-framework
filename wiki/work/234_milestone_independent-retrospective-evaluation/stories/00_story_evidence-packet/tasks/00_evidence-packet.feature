@cli @work @validate @executable
Feature: Inspect the evidence before sharing it
  Rule: R1 · Inspect the evidence before sharing it
    Scenario: E1 · Inspect a milestone and its children
      Given a decision, raw correction, finding and the original session's interpretation
      When I preview a retrospective for the owner or one story
      Then the packet includes the objective, relevant decisions and attributed observations separately from interpretation
      And an unrelated sibling is excluded from a story preview

    Scenario: E2 · Distinguish executed checks from declarations and gaps
      Given declared controls and a recorded run
      When I inspect the evidence
      Then I can tell which checks ran and see gaps without mistaking an override for a pass

    Scenario: E3 · Match earlier lessons across owners, stages and kinds
      Given relevant earlier lessons with different owners, stages and classifications
      When I preview a similar incident
      Then the earlier lessons remain identifiable and unrelated lessons do not displace them

    Scenario: E4 · Confine an optional incident to the project
      Given an incident report
      When I link it to the evaluation
      Then I can review its source and text without following traversal, symlinks or external URLs
      And excessive or unavailable evidence cannot yield a clean opinion
