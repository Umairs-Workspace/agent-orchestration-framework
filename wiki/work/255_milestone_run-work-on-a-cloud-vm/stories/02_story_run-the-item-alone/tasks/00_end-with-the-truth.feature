@cli @work @work-stream
Feature: Report the result from the item, not the exit code

  @executable
  Scenario: An accepted item is done
    Given a run whose item is accepted
    When the loop ends
    Then the run is `done`

  @executable
  Scenario: A halted loop needs the operator
    Given a loop that exits 0 with its item unfinished
    When the loop ends
    Then the run is `needs-you`

  @executable
  Scenario: A waiting question is the reason
    Given a loop that halted on a question
    When the operator asks for its status
    Then the question is given as the reason

  @executable
  Scenario: The time limit ends the run
    Given a run that reaches its time limit
    When the limit passes
    Then the loop is stopped and its work is saved
