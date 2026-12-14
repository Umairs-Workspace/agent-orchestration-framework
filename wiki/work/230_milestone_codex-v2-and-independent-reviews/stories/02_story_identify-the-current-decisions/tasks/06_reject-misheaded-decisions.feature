@cli @work @validate @executable @bug @finding-F-38
Feature: Reject a malformed decision heading

  Scenario: Reject a malformed decision heading
    Given an otherwise complete decision under a level-three heading
    When the owner revision is checked
    Then the register is invalid and review remains owed
