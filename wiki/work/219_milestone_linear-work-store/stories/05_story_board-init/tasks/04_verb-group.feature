@cli @work @board
Feature: The board verbs live under one command group
  Rule: R6 · The board verbs live under "aof work board"
    @executable
    Scenario: E19 · Publish previews the stream under its new name
      When "aof work board publish --dry-run" runs over a recorded board
      Then it previews the stream's publication exactly as 219/02's verb did
      And "aof work publish-stream" is not a command

    @executable
    Scenario Outline: E20 · The shipped names still run and name their replacement
      When "<old>" runs
      Then it does what "<new>" does
      And stderr names "<new>"

      Examples:
        | example | old                             | new                             |
        | E20     | aof work board-access           | aof work board access           |
        | E20     | aof work resync-board 17/02     | aof work board resync 17/02     |

    @executable
    Scenario: E21 · Remedies name the new verbs
      When a board conflict stops the loop, and when the desktop preflight probes board access
      Then the conflict names "aof work board resync <ref>" and the preflight runs "aof work board access"

    @executable
    Scenario: The new verbs are registered in every census that lists the work commands
      When the command inventory, the CLI bijection, the route coverage and the command-core contract are checked
      Then each lists board init, board publish, board access and board resync, and the two aliases
      And the usage surfaces never show the bare "aof work board" serve verb that 25/ADR-001 retired
