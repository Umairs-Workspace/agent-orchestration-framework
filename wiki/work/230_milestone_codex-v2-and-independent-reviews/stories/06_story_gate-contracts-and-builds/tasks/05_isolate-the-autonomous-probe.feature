@cli @work @work-stream @executable @bug @finding-F-05
Feature: Exercise the autonomous dry run after milestone 229 closes

  Scenario: An actionable fixture still reaches the decision policy
    Given the live stream has completed milestone 229
    And an isolated fixture has an actionable milestone
    When I dry run start and loop with the autonomous flag on that fixture
    Then both commands accept the flag and describe decisions settled from evidence
    And the live milestone remains done
