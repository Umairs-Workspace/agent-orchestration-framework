@cli @work @work-stream @executable @bug @finding-F-18
Feature: Keep reviewed choices in scope after relabelling

  Scenario Outline: Relabelling does not revive an earlier clean subset
    Given a clean review for D1 followed by an outstanding challenge to D2 in a review of D1 and D2
    When D2 is marked <stage> without changing its decision
    Then D2 is still a member and its finding remains owed
    And a new operational entry still stays out of scope

    Examples:
      | stage  |
      | build  |
      | verify |
