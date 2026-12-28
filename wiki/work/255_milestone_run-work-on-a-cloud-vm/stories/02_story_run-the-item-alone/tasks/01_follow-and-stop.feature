@cli @work @work-stream
Feature: Follow a run and stop it

  @executable
  Scenario: A run on a live VM is never called lost
    Given a run whose VM is there, or whose pool does not answer
    When the operator asks for its status
    Then it is not `lost`

  @executable
  Scenario: A run whose VM went away is lost
    Given a run whose VM has gone before its end
    When the operator asks for its status
    Then it is `lost`

  @executable
  Scenario: Stopping keeps the work
    Given a loop that ignores a request to stop
    When the operator runs `aof cloud stop`
    Then the loop is ended and its work is saved
