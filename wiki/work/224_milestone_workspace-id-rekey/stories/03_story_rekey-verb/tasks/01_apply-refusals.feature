@cli @work @board @executable
Feature: The apply refuses when it cannot be safe
  In order that a rekey never races a daemon or a live dispatch
  the apply holds the node's launcher lock and refuses on any blocker (224/ADR-004, ADR-005)

  Background:
    Given an isolated global home whose stores hold "a1"

  Rule: R3 · The apply refuses when it cannot be safe

    Scenario: E7 · A running daemon refuses the apply but not the preview
      Given the launcher lock is held by the live process 4242
      When the operator runs `aof mesh rekey --from a1 --to c9 --apply`
      Then the verb refuses with `rekey-daemon-running` and names pid 4242
      And every store and file on the node is unchanged
      When the operator runs `aof mesh rekey --from a1 --to c9`
      Then the preview is printed

    Scenario: E8 · A blocker refuses the whole apply
      Given the assignment "as-9" for item 42 is running under "a1"
      When the operator runs `aof mesh rekey --from a1 --to c9 --apply`
      Then the verb refuses and lists "as-9" and item 42 as the blocker
      And every store and file on the node is unchanged
      And the launcher lock is free afterwards

    Scenario Outline: E9 · A malformed pair of ids is refused before anything is read
      When the operator runs `aof mesh rekey --from <from> --to <to>`
      Then the verb refuses with <code>

      Examples:
        | example | from  | to    | code                |
        | E9      | c9    | c9    | `rekey-same-id`     |
        | E9      | ../a1 | c9    | `rekey-id-invalid`  |
        |         | a1    |       | `invalid-input`     |

  Scenario: The lock is released after a successful apply
    When the operator runs `aof mesh rekey --from a1 --to c9 --apply`
    Then the launcher lock is free afterwards
