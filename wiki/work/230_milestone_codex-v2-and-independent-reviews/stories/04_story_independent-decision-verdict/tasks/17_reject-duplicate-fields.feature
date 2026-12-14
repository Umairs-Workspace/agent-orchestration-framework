@cli @work @work-stream @executable @bug @finding-F-27
Feature: Reject ambiguous decision reports

  Scenario Outline: A report repeats a member
    Given an otherwise valid decision report
    When its JSON repeats <member>
    Then it supplies no verdict

    Examples:
      | member                                  |
      | verdict and findings with a clean result |
      | an escaped name inside a finding         |
