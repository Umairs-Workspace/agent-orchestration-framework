@cli @adapter
Feature: Serve only the user who started it

  @executable
  Scenario: On macOS and Linux only this user can reach the gateway
    When the gateway starts on a socket
    Then the socket and its folder admit this user only
    And a folder that other users can open is refused

  @executable
  Scenario: On a port the gateway needs its token
    When a session is asked for without the token
    Then nothing starts
    And only this user can read the token, which is gone after the gateway stops

  @executable
  Scenario: A second gateway is refused
    Given a gateway is running
    When another is started at the same address
    Then the second is refused and the first keeps working

  @executable
  Scenario: Stopping the gateway stops its sessions first
    When the gateway stops while sessions are running
    Then every session is stopped before it exits

  @manual
  Scenario: The gateway runs on Windows
    When `aof mesh gateway --serve` runs on Windows and a program there runs a session through it
    Then the session completes
    And only the signed-in user can read the token file
