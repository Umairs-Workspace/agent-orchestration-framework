@cli @work @work-stream @executable @bug @finding-F-10
Feature: Check capture alongside grade on a repeated build

  Scenario: Restart a graded or ungraded loop
    Given builds with and without a configured grade
    When the loop records and reopens each build
    Then each build retains the intended change evidence
    And only the graded build carries the grade and its baseline
    And no unrelated field or extra grading step appears
