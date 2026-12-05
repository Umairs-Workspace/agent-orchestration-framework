@cli @work @board
Feature: A definition declares that only control nodes reach its board
  Rule: R1 · A definition may declare that only control nodes reach its board
    @executable
    Scenario: E1 · A control-only definition loads and reads as control
      Given a definition declaring "access: control"
      When the workspace's board access is read
      Then it reads as control

    @executable
    Scenario: E2 · Existing definitions stay reachable from any node
      Given the Azure example definition and the alternate board definition, neither declaring access
      When each workspace's board access is read
      Then each reads as any node

    @executable
    Scenario: E3 · An unknown access value is refused
      Given a definition declaring "access: workers"
      When the board is loaded
      Then loading fails with work-board-definition-invalid naming /access

    @executable
    Scenario Outline: Board access is read without loading the adapter
      Given a workspace whose work.store is <store>
      When its board access is read
      Then it answers <access> and no adapter module is imported

      Examples:
        | store                                        | access      |
        | files                                        | none        |
        | a manifest declaring access: control         | control     |
        | a manifest declaring no access               | any         |
        | a manifest that fails validation             | the refusal |
