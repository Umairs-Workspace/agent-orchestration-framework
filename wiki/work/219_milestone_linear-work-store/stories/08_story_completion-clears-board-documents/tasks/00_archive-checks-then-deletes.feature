@cli @work @board
Feature: Archive deletes only what reads back from the board
  Rule: R1 · Archive deletes only what reads back from the board
    Background:
      Given a recorded Linear workspace whose definition declares documents "board"
      And milestone 00 accepted, with its stories, tasks, documents and one diagram on the board

    @executable
    Scenario: E1 · An accepted milestone that reads back is cleared of its board-held files and archived
      When "aof work archive 00" runs
      Then its documents, tasks and diagrams are pushed and each reads back identical
      And SPEC.md, ARCHITECTURE.md, every STORY.md, EXAMPLES.md and .feature file and diagrams/*.svg are deleted
      And the folder is moved to archive/00_milestone_ingest

    @executable
    Scenario: E2 · A document that does not read back stops the archive
      Given a teammate edits story 00/03's description on Linear between the push and the check
      When "aof work archive 00" runs
      Then it fails naming STORY.md 00/03
      And no file is deleted and the folder is not moved

    @executable
    Scenario: E3 · An unreachable board stops the archive
      Given the recorded board refuses every request
      When "aof work archive 00" runs
      Then it fails naming the board access fault
      And no file is deleted and the folder is not moved

    @executable
    Scenario: A latched conflict is refused until it is resynced
      Given story 00/03 holds a work-board-document-conflict
      When "aof work archive 00" runs
      Then it is refused naming story 00/03 and "aof work board resync 00/03"
      And nothing is pushed, deleted or moved
