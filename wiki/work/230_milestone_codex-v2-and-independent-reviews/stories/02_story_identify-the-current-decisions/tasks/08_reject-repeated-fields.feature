@cli @work @validate @executable @bug @finding-F-40
Feature: Reject conflicting register fields

  Scenario: Reject conflicting register fields
    Given a repeated Decision field before an unchanged final value
    When the owner revision is checked
    Then the register is invalid and a clean verdict cannot carry over
