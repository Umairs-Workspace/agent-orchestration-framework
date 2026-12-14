@cli @work @work-stream @executable @bug @finding-F-29
Feature: Preserve a delivered answer across a skip request

  Scenario: A delivered return still needs acknowledgement
    Given the answer channel has recorded a return for a parked decision
    When the operator requests a skip before acknowledgement
    Then the skip cannot discard that answer
    And recovery records the return exactly once
