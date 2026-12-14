@cli @work @work-stream @executable @bug @finding-F-41
Feature: Apply the one-run reviewer to every owner in scope

  Scenario: Apply the one-run reviewer to every owner in scope
    Given two owners with distinct decisions and no standing review setting
    When a range asks for a reviewer and reaches the second owner
    Then the second owner owes review of its own decisions even if the first owner passed
