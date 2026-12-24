@cli @adapter
Feature: Drive a session through the gateway

  @executable
  Scenario: A session behaves the same through the service as in the caller's own process
    When a program runs the same session through the service and in its own process
    Then the prompt, environment and session settings reach the agent unchanged both ways
    And identity, usage, activity, questions and output reach the program in the same order both ways

  @executable
  Scenario: The program can type into a session and stop it
    When the program sends input and then a stop
    Then the agent receives the input
    And the session ends and says it was stopped

  @executable
  Scenario: A program that goes away stops its session
    When the program disconnects while its session is running
    Then the gateway stops that session

  @manual
  Scenario Outline: A signed-in agent completes a session through the service
    Given `agentGateway` is set to `grpc` and `<agent>` is signed in on this machine
    When AOF runs one session
    Then the session completes and its output is shown while it runs

    Examples:
      | agent  |
      | claude |
      | codex  |
