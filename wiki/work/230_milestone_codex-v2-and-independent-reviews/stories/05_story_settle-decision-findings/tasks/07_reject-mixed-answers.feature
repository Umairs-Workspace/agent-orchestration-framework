@cli @work @work-stream @executable @bug @finding-F-28
Feature: Refuse conflicting operator actions

  Scenario: A reason gives two possible answers
    Given a current decision token
    When the operator answers keep until June or return
    Then the answer is refused and the same question stays open
