@cli @distribution
Feature: Start at login with no window

  @executable
  Scenario Outline: Install registers login start
    When I run `aof app install` on <system>
    Then the app is registered to start when I log in, by <entry>

    Examples:
      | system  | entry                               |
      | macOS   | a LaunchAgent in my account         |
      | Windows | a `Run` registry value in my account |

  @executable
  Scenario: Login start can be turned off
    When I run `aof app install --no-autostart`
    Then the login entry is gone

  @executable
  Scenario: `aof app run` asks for the window when login start is registered on macOS
    Given the app starts through the login entry, which opens no window
    When I run `aof app run`
    Then the start asks for the window

  @manual
  Scenario: Logging in to macOS shows only the menu bar icon
    Given I ran `aof app install`
    When I log out and back in
    Then the AOF icon is in the menu bar and no window is open
    And `aof app run` opens the window

  @manual
  Scenario: Logging in to Windows shows only the tray icon
    Given I ran `aof app install`
    When I sign out and back in
    Then the AOF icon is in the tray, with no window and no console
    And `aof app run` opens the window
