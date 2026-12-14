@executable @bug @finding-F-23
Feature: Accept legitimate review liveness events without weakening record protection

  Scenario: Installed hooks record tool activity
    Given the current review is running on an unchanged owner
    When the installed hook creates the queue or appends to earlier events
    Then the otherwise valid decision report is checked

  Scenario Outline: A queue change outside the hook contract
    Given the current review is running on an unchanged owner
    When the queue change is <change>
    Then the review is incomplete

    Examples:
      | change                              |
      | an event for another run            |
      | replacement of earlier events       |
      | deletion of earlier events          |
      | a future timestamp                  |
      | an unexpected field                 |
      | an incomplete event                 |
      | a change to the separate batch file |
