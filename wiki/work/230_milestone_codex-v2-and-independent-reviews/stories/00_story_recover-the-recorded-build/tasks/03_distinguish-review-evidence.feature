@cli @work @work-stream @executable @bug @finding-F-06
Feature: A different review cannot stand in for code review

  Scenario: A decision report clears only its own gate
    Given a build owes code review and the owner has an outstanding decision review
    When a valid clean decision report is recorded for the current decision revision
    Then the decision review clears
    But accepting the build still refuses with code-review-missing

  Scenario: Reject a code report on a decision run
    Given an open decision review
    When I submit a code review report on that run
    Then the report is rejected as review-result-invalid
    And neither review is credited
