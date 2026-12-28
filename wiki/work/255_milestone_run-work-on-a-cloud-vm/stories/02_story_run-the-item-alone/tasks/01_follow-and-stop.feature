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

  @executable @bug @finding-F-02
  Scenario: A VM that stopped is not called gone
    Given a run whose VM stopped before its end
    When the operator asks for its status
    Then it is `lost`, and says that the VM is still there and may hold work

  @executable @bug @finding-F-15
  Scenario: A run that has begun is not a failed set-up
    Given a run that began just as the command that started it went away
    When the operator asks for its status
    Then it is not `failed`

  @executable @bug @finding-F-25
  Scenario: A VM without a status is asked
    Given a run whose VM is up and has pushed no status
    When the operator asks for its status or collects it
    Then the VM itself is asked

  @executable @bug @finding-F-25
  Scenario: A run whose log says it ended can still be stopped
    Given a log that says the run has ended, and a VM that is still at work
    When the operator stops the run
    Then the VM is asked to stop
