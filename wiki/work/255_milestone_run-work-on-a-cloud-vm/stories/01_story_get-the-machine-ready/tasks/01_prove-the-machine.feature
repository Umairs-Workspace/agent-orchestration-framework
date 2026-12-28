@cli @work @work-stream
Feature: Prove the machine before the item starts

  @executable
  Scenario: A machine with nothing on it is prepared
    Given a fresh Linux machine
    When it is prepared
    Then aof, Claude Code and the project are on it

  @executable
  Scenario: Preparing again repeats nothing
    Given a prepared machine
    When it is prepared again
    Then every step finds its work done

  @executable
  Scenario: A setup that fails leaves nothing behind
    Given a setup step that fails
    When the run ends
    Then it is `failed`, names the step, and leaves no VM and no push key

  @executable
  Scenario: A refused Claude token stops the run
    Given a token that Claude refuses
    When the machine is proven
    Then the run ends before the item starts

  @executable @bug @finding-F-11
  Scenario: A push key whose answer was lost is removed
    Given a push key that was added although its answer never came
    When the setup fails
    Then no push key of that run is left

  @executable @bug @finding-F-18
  Scenario: Nothing starts without the operator's word
    Given a machine that is ready, and a connection that broke before the operator's machine heard so
    When the wait for its word is over
    Then no work has started

  @executable @bug @finding-F-26
  Scenario: A key list that cannot be read is not an empty one
    Given a list of push keys that cannot be read
    When a run is cleaned up
    Then the operator is told that the key was not removed, and can try again
