@cli @distribution
Feature: Install, run and stop the app

  @executable
  Scenario: `aof app` lists its commands
    When I run `aof app`
    Then I see `install`, `run` and `stop`

  @executable
  Scenario Outline: The old command names the new one
    When I run `aof mesh desktop <verb>`
    Then nothing runs and I am told to use `aof app <verb>`

    Examples:
      | verb    |
      | install |
      | run     |
      | stop    |

  @executable
  Scenario: Install uses the app already in place
    Given the app was placed by a local build
    When I run `aof app install` without naming a build
    Then that app is kept

  @executable
  Scenario: Running an app that is not installed
    When I run `aof app run` before installing
    Then nothing starts and I am told to run `aof app install`
