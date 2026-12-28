@cli @work @work-stream
Feature: Keep both secrets in memory

  @executable
  Scenario: Neither secret is in a process's arguments
    When the job runs
    Then neither the Claude token nor the push key is in any process's arguments

  @executable
  Scenario: The job cannot reach the push key
    When the job runs
    Then it has the Claude token and no way to the push key
