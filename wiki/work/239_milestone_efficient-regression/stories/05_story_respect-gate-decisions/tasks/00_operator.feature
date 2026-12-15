@cli @work @work-stream
Feature: Respect a full-run decision across sessions
  Rule: R1 · Remember the operator’s answer across runtimes
    @executable
    Scenario: E1 · One request for a fourth launch
      Given a pending fourth launch after three attempts
      When a different runtime requests the same launch
      Then I can see the existing decision, uncovered checks, alternatives and remaining budget
      And no second question or equivalent whole-tree trial is launched

    @executable
    Scenario: E2 · A new commit cannot reverse a decline
      Given I declined the fourth launch
      When a new session retries with changed wording on a new commit
      Then the decline still applies until I explicitly reopen the decision
      And reopening alone does not authorise a launch
