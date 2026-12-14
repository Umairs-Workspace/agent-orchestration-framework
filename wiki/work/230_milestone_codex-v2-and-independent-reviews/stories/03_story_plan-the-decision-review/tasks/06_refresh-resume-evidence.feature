@cli @work @work-stream @executable @bug @finding-F-43
Feature: Show current coverage on resume

  Scenario: Show current coverage on resume
    Given a clean review followed by a new decision
    When the loop resumes
    Then the pinned reviewer and budget remain and the changed decision set is outstanding
