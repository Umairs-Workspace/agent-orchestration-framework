@cli @work @work-stream @executable @bug @finding-F-26
Feature: Reserve the launch for the coordinator holding the lock

  Scenario: A public code review drive names the active decision run
    Given the coordinator created a real running decision review
    When another caller passes that run ID to the code review command
    Then no session starts and the active review remains untouched
    And the coordinator can launch its own reviewer once
