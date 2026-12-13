@docs @assets @work-stream
Feature: A build owner can tell when to use a helper

  Background:
    Given the installed version 2 build instructions and delegation guide

  Rule: R2 · The session weighs independent work within the effective mode and available capacity

    @executable
    Scenario: E4 · Separate files still share an unresolved decision
      Given the mode is unset and one helper slot is free
      When the test and implementation depend on an undecided return type
      Then the guidance keeps those edits together until the decision is settled
      And it calls for explaining the choice to work inline

    @executable
    Scenario: E5 · Explicit solo mode rules out even an independent search
      Given two free helper slots and an orchestrated workspace
      When I read the build instructions for --solo
      Then they require zero helpers including read-only searches

    @executable
    Scenario: E6 · A configured Codex tier alone cannot launch a helper
      Given a model pin for aof-helper-standard and a launcher accepting only task names
      When I consult the Codex instructions for a large independent test suite
      Then they direct me to work inline and explain the launcher limit
      And they prohibit claiming a named helper or model ran on the strength of the pin

    @executable
    Scenario Outline: The owner applies the effective mode and bound to each assignment
      Given a capable launcher and a dispatch bound of 2 with <busy> active helpers
      When I consult the guidance under <mode> for <work>
      Then the guidance says to <choice>

      Examples:
        | mode                                | busy | work                          | choice                               |
        | v2 default                          | 1    | independent test files        | allow at most one more helper        |
        | orchestrated                        | 2    | a broad search                | start no further helper at capacity  |
        | configured solo                     | 0    | independent test files        | work inline                          |
        | loop build solo over orchestrated   | 0    | a broad search                | work inline                          |
        | orchestrated                        | 0    | two edits to the same file    | avoid concurrent edits               |
        | orchestrated                        | 0    | a one-line spelling fix       | work inline                          |
