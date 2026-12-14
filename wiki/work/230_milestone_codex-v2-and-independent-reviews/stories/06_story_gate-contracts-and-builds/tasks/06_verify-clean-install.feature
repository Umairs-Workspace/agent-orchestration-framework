@cli @assets @distribution @executable @bug @finding-F-08
Feature: Run the existing UI build check on a prepared checkout

  Scenario: The package manager resolves the UI tools from the workspace root
    Given an immutable install with the UI build tools hoisted to the workspace root
    When the fleet board smoke test runs in that checkout
    Then it exercises the UI build and checks the resulting surface
    And a missing build tool or a failed compilation still fails the test
