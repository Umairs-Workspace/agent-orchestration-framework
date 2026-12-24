@cli @adapter
Feature: Hold the gateway to a named list

  @executable
  Scenario Outline: Adding to the gateway fails the checks
    When <something> is added to the gateway without editing the named list
    Then the architecture checks fail and name it

    Examples:
      | something              |
      | a package dependency   |
      | a module               |
      | a call                 |
      | a second host in AOF   |

  @executable
  Scenario: The gateway does not load AOF's work store
    When the running service's modules are listed
    Then none of them is the work store
