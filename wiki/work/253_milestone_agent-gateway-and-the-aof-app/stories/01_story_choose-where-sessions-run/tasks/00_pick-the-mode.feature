@cli @adapter
Feature: Pick the mode in the machine's config

  @executable
  Scenario: A machine that says nothing runs sessions itself
    Given no `agentGateway` setting
    When AOF runs a session
    Then it runs in AOF's own process

  @executable
  Scenario: A machine set to `grpc` sends its sessions to the gateway
    Given `agentGateway` mode is `grpc`
    When AOF runs a session
    Then the gateway receives its prompt

  @executable
  Scenario: `integrated` can name another module
    Given `agentGateway` names a module, relative to the config file's folder
    When AOF runs a session
    Then that module provides it

  @executable
  Scenario: The system picks the connection profile
    When no profile is named
    Then Windows uses the `windows` profile, and macOS and Linux use the `macos` one

  @executable
  Scenario: A project cannot change where sessions run
    Given a project's own config sets `agentGateway`
    When AOF runs a session there
    Then the machine's setting is the one used
