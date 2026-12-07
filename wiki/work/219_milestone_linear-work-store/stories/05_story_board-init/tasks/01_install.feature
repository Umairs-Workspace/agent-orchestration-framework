@cli @work @board
Feature: Init installs the template into the project and selects it
  Rule: R2 · Init installs the template into the project and selects it
    @executable
    Scenario: E4 · A project with no board gets the template and selects it
      Given a project with no work.store
      When "aof work board init linear" runs
      Then the template is copied to .aof/boards/linear/
      And work.store.manifest reads ".aof/boards/linear/board.yaml"

    @executable
    Scenario: E5 · A project on another board is refused
      Given a project whose work.store.manifest names .aof/boards/azure-devops/board.yaml
      When "aof work board init linear" runs
      Then it fails with board-init-other-board naming the selected manifest
      And nothing is written

    @executable
    Scenario: E6 · An installed, edited copy is adopted and kept
      Given .aof/boards/linear/ is installed and its board.yaml was edited to team VOI
      When "aof work board init linear" runs again
      Then the edited board.yaml is unchanged and the installed copy is used

    @executable
    Scenario: Values the adapter chooses are written into the project's copy
      Given the adapter's setup answers board.team VOI
      When init completes
      Then the project's board.yaml reads team VOI under board
      And the template's own board.yaml is unchanged
