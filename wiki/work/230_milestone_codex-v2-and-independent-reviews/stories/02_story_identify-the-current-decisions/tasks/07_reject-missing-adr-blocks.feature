@cli @work @validate @executable @bug @finding-F-39
Feature: Reject an unaddressable ADR

  Scenario: Reject an unaddressable ADR
    Given a level-three ADR declaration without a matching level-two block
    When the owner revision is checked
    Then the revision is invalid and review remains owed
