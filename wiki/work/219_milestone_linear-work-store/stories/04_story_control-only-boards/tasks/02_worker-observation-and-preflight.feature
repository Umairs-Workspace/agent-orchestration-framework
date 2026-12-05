@cli @work @board
Feature: A worker neither polls nor probes a control-only board
  Rule: R3 · A worker neither polls nor probes a control-only board
    @executable
    Scenario: E7 · A worker arms no poll for a control-only board
      Given worker aof-wsl serves workspace orchard, whose definition declares "access: control"
      When aof-wsl's launcher arms its work-item observations
      Then no board poll is armed for orchard and aof-wsl makes no board request

    @executable
    Scenario: E8 · A worker's preflight names the control-only board and does not probe it
      Given worker aof-wsl serves workspace orchard, whose definition declares "access: control"
      When the desktop preflight runs on aof-wsl
      Then the board-access row names orchard as control-only and not probed
      And the row does not fail and no board-access probe is started

    @executable
    Scenario: E9 · The control node probes the board as before
      Given the control node serves workspace orchard, whose definition declares "access: control"
      When the desktop preflight runs on the control node
      Then the board-access probe runs for orchard in the daemon's environment, as in 209/04

    @executable
    Scenario Outline: Which node polls a board depends on its access and the node's role
      Given a node that is <role> serves a workspace whose definition declares <access>
      When the node's launcher arms its observations
      Then a board poll is <armed>

      Examples:
        | role            | access          | armed     |
        | the control     | access: control | armed     |
        | a worker        | access: control | not armed |
        | a worker        | no access key   | armed     |
        | the control     | no access key   | armed     |
