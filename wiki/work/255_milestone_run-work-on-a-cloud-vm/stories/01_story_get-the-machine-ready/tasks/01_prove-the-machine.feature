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
