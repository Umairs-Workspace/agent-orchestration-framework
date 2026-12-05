@cli @work @board
Feature: Init picks the team and prepares the board, keeping what exists
  Rule: R4 · Init picks the team
    @executable
    Scenario: E12 · A single team is chosen without asking
      Given the app reaches team VOI only
      When init runs
      Then board.team is VOI and nothing was asked

    @executable
    Scenario: E13 · Several teams are asked about, unless one is set
      Given the app reaches teams VOI and OPS
      When init runs in a terminal
      Then the operator is asked to choose between VOI and OPS
      When init runs with --set board.team=VOI
      Then nothing is asked and board.team is VOI

  Rule: R5 · Init prepares the board and keeps what exists
    @executable
    Scenario: E14 · Missing labels are created and existing statuses adopted
      Given a recorded workspace shaped like VoiceVox on 2026-12-05
      When init runs
      Then every state and project status the definition names is adopted
      And the "Work type" group and its seven labels are created for issues and for projects, each with its description

    @executable
    Scenario: E15 · An empty description is filled and written text is kept
      Given the project status Paused has no description and In Review reads "All work is built and waiting for review or acceptance"
      When init runs
      Then Paused carries the template's description and In Review keeps its text

    @executable
    Scenario: E16 · A second run changes nothing
      Given init has completed once
      When it runs again
      Then no create or update is sent and it reports the board ready

    @executable
    Scenario: E17 · Without the admin scope, init lists what an administrator must create
      Given the recorded workspace refuses the admin scope
      When init runs
      Then nothing is created
      And each missing status and label is listed by name with where to create it, and init exits 1

    @executable
    Scenario: E18 · A dry run writes nothing anywhere
      When "aof work board init linear --dry-run" runs on a project with no board and no credentials
      Then it lists the copy, the manifest change, that sign-in is needed and each item it would create
      And nothing is written to the project, the credentials directory or the board

    @executable
    Scenario: The admin token is used for the creates only and never stored
      When init prepares the board over the recorded workspace
      Then the admin-scoped token is minted once, used only for the create requests, and written nowhere
