@cli @work @work-stream
Feature: Push safely, and keep trying

  @executable
  Scenario: A failed push is made good
    Given a push that fails
    When the next save runs
    Then it sends everything the failed one held

  @executable
  Scenario: The token is never pushed
    Given the Claude token in a file, a file name or a commit message
    When the work is saved
    Then that work is not pushed

  @executable
  Scenario: A log is pushed without the token
    Given the Claude token in a log
    When the log is pushed
    Then the token has been cut out
