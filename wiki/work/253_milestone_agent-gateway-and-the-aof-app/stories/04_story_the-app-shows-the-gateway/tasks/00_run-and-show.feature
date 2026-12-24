@ui @adapter
Feature: Run the gateway and show its state

  @executable
  Scenario: The app runs the gateway unless the machine turns it off
    When the app asks whether to run the gateway
    Then the answer is yes by default
    And no when `agentGateway.service` is `false` or the setting cannot be read

  @executable
  Scenario Outline: The tray menu says how the gateway is
    Given the gateway is <state>
    When the tray menu opens
    Then it says "Agent gateway: <state>"

    Examples:
      | state      |
      | running    |
      | restarting |
      | stopped    |

  @manual
  Scenario Outline: The built app shows the gateway on a real machine
    Given the app is running on <system>
    When the gateway is stopped and started from the window
    Then the window and the tray menu both follow it

    Examples:
      | system  |
      | macOS   |
      | Windows |
