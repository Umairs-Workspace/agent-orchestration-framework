@cli @work @work-stream @executable @bug @finding-F-33
Feature: Limit large diff instructions to the captured paths

  Scenario: The diff is too long for the review handoff
    Given a sealed change with a large diff and unrelated bookkeeping
    When the reviewer follows the supplied Git instructions
    Then only the listed literal paths are returned
