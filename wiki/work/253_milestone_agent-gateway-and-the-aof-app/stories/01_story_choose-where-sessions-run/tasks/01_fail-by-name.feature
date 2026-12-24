@cli @adapter
Feature: Fail by name and never fall back

  @executable
  Scenario: An unreachable gateway fails the run
    Given mode is `grpc` and no gateway is running
    When a session is asked for
    Then it fails and names the gateway
    And nothing starts in the other mode

  @executable
  Scenario: A setting that is not understood stops the session
    Given an unknown mode, or a module that cannot be used
    When AOF runs a session
    Then nothing starts and the message says why
