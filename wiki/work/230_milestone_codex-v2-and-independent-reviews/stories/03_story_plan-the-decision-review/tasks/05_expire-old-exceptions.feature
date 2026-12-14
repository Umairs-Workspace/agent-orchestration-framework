@cli @work @work-stream @executable @bug @finding-F-42
Feature: Expire an exception after a different revision

  Scenario: Expire an exception after a different revision
    Given an operator skipped A before a review of A and B found a problem
    When B is removed without settling that review
    Then the old skip cannot clear review and a fresh decision is required
