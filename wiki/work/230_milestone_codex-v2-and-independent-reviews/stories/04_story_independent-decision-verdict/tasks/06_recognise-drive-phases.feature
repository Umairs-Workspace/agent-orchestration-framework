@cli @adapter @work-stream @executable @bug @finding-F-09
Feature: Verify the complete list of drive phases

  Scenario: A retired spelling suggests the current alternatives
    Given decision-review is an available drive phase
    When I try to drive the retired continue phase
    Then the command refuses it and lists build and decision-review separately
    And the accepted phases omit continue
