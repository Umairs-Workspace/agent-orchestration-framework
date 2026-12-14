@cli @work @work-stream @executable @bug @finding-F-07
Feature: Keep unrelated CLI commands within their startup budgets

  Scenario: Find a work item without launching a reviewer
    Given a source checkout with both review workflows available
    When I run work find 160 through the CLI entry point
    Then the lookup returns the item within the recorded module ceiling
    And the version probe still loads no command surface
