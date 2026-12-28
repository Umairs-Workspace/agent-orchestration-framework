@cli @work @work-stream
Feature: Keep both secrets in memory

  @executable
  Scenario: Neither secret is in a process's arguments
    When the job runs
    Then neither the Claude token nor the push key is in any process's arguments

  @executable
  Scenario: The job is not told of the push key
    When the job runs
    Then it is given the Claude token, and nothing it is given names the push key or its agent

  @executable @bug @finding-F-05
  Scenario: Work that holds the token waits on the VM
    Given finished work that holds the Claude token
    When the run ends
    Then the VM keeps the work for as long as the status promises, and no longer than its lease

  @executable @bug @finding-F-14
  Scenario: A shortened line holds no part of the token
    Given a last line of the log that holds the Claude token where it would be cut
    When the status is written
    Then no part of the token is in it
