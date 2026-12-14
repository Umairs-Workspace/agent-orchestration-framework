@cli @work @work-stream @executable @bug @finding-F-30
Feature: Check the previous scope before accepting a fix baseline

  Scenario: An intervening edit changes a reviewed test
    Given the prior build changed an implementation and its test
    And an edit changes the test after review and before a fix starts
    When the fix changes only the implementation
    Then the fix cannot certify the intervening edit without a fresh review
