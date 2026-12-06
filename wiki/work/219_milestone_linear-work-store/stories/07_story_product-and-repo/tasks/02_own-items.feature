@cli @adapter @board
Feature: Each repo reads and writes only its own items
  Rule: R3 · Each repo reads and writes only its own items
    Background:
      Given a recorded Linear workspace on team VOI holding the items of two repos, software-factory and voicevox-app, each with a project "00 · …"

    @executable
    Scenario: E7 · Two repos' items with the same ref never mix
      When "aof work list" runs in software-factory
      Then it lists only software-factory's 00
      And no work-board-ambiguous-ref fault is raised

    @executable
    Scenario: E8 · A relation to another repo's item is not read, and is kept on write
      Given voicevox-app's project 03 blocks software-factory's project 00
      When software-factory reads project 00 and then writes its dependencies
      Then project 00 reads with no dependency on software-factory's own 03
      And the relation from voicevox-app's 03 is still on the board

    @executable
    Scenario: E9 · An item whose Repo label was removed reads as missing
      Given a teammate removed the Repo label from software-factory's project 00
      When software-factory takes a snapshot
      Then milestone 00 reports work-board-linked-item-missing, and work on it stops

    @executable
    Scenario: E10 · Another repo's edits do not reach this repo's change feed
      Given the poll's cursor is set
      When a teammate edits voicevox-app's issue 00/02
      Then software-factory's next poll reports no change

  Rule: R4 · AOF leaves a team's own project milestones alone
    @executable
    Scenario: E12 · A project milestone and its issues are kept as they are
      Given a teammate added project milestone "Beta" to project 00 and assigned issue 00/03 to it
      When story 00/03's status is moved and its documents are pushed
      Then project milestone "Beta" still exists and issue 00/03 is still assigned to it
      And no request sets or clears an issue's project milestone
