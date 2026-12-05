@cli @work @board
Feature: The control node never assigns a control-only board's items to a worker
  Rule: R2 · The control node never assigns a control-only board's items to a worker
    @executable
    Scenario: E4 · Assigning a control-only board's item to a worker is refused
      Given workspace orchard selects a definition declaring "access: control"
      And worker aof-wsl holds orchard's published repo
      When the operator assigns 17/02 to aof-wsl
      Then the assignment is refused with assignment-board-control-only naming orchard and aof-wsl
      And no assignment is minted and no directive is sent

    @executable
    Scenario: E5 · The control node may take the item itself
      Given workspace orchard selects a definition declaring "access: control"
      When the operator assigns 17/02 to the control node
      Then the assignment is minted

    @executable
    Scenario: E6 · A board without the key assigns as before
      Given workspace grove selects the Azure example definition, which declares no access
      When the operator assigns 05/01 to aof-wsl
      Then the assignment is minted as in 209

    @executable
    Scenario Outline: The control-only gate sits beside the existing target gates
      Given workspace orchard selects a definition declaring "access: control"
      When the operator assigns 17/02 to <target> through <door>
      Then the answer is <answer>

      Examples:
        | target           | door                | answer                                     |
        | aof-wsl          | the CLI             | refused with assignment-board-control-only |
        | aof-wsl          | the fleet UI        | HTTP 409 with assignment-board-control-only |
        | an unknown node  | the CLI             | refused with assignment-target-unknown     |
        | the control node | the fleet UI        | minted                                     |
