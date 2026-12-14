@cli @adapter @work-stream @executable @bug @finding-F-12
Feature: Check worker dependencies after review integration

  Scenario: The configured worker stays within its dependency limit
    Given a worker configured for native phases and review
    When I check the dependencies it loads before a session
    Then each reachable module fits the reviewed dependency budget
    And the session driver remains independent of mesh lifecycle code
