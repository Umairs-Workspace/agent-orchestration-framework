@cli @work @work-stream
Feature: The command names the place

  @executable
  Scenario Outline: The pool VM commands have a place in their name
    Given a machine whose config declares a pool
    When the operator runs `<command>`
    Then it does what `<before>` did, with the same options

    Examples:
      | command                | before               |
      | aof cloud vm check     | aof cloud check      |
      | aof cloud vm run <ref> | aof cloud run <ref>  |

  @executable
  Scenario Outline: The old names start nothing
    Given an item that could be started
    When the operator runs `<old>`
    Then it refuses and names `aof cloud claude <verb>` and `aof cloud vm <verb>`
    And no VM, branch or session is created

    Examples:
      | old                 | verb  |
      | aof cloud run <ref> | run   |
      | aof cloud check     | check |
