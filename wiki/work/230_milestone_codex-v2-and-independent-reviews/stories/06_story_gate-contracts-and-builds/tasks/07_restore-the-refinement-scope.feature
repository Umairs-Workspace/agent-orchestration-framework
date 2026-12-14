@cli @work @work-stream @executable @bug @finding-F-14
Feature: Restore the refinement scope independently of autonomy

  Scenario: Resume the remaining scope after a decision review
    Given saved checkpoints for each combination of whole-scope and autonomous refinement
    When the review clears and I inspect each printed handoff
    Then only an explicit true whole-scope flag restores --all
    And the autonomous choice changes only --autonomous
