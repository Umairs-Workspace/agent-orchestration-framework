@cli @work @work-stream @executable @bug @finding-F-31
Feature: Capture undeclared source under the work directory

  Scenario: A work directory contains source and status records
    Given the build changes an undeclared helper in the work directory and a status record
    When the reviewer recovers the build
    Then the helper is in scope and the status record stays out
    And a later helper edit makes the review stale
