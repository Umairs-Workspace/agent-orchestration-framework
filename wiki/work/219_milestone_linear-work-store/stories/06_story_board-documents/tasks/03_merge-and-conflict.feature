@cli @work @board
Feature: An edit made on Linear is never lost
  Rule: R4 · An edit made on Linear is never lost
    Background:
      Given a recorded Linear workspace whose definition declares documents "board"
      And milestone 00 with story 00/03 published, and their text pushed

    @executable
    Scenario: E15 · A teammate's edit between phases is pulled in
      Given a teammate rewrote the SPEC overview of milestone 00 on Linear
      When "aof work run-start 00/03" runs
      Then SPEC.md 00 in wiki/work holds the teammate's text
      And no conflict is latched

    @executable
    Scenario: E16 · Edits to different parts of a document are merged
      Given a teammate added a paragraph at the end of ARCHITECTURE on Linear
      And refine rewrote ADR-001 in ARCHITECTURE.md in wiki/work
      When the refine's run completes
      Then the board and wiki/work both hold the teammate's paragraph and refine's ADR-001

    @executable
    Scenario: E17 · Two lanes' STATE.md appends both reach the board
      Given lane A pushed a new line at the end of STATE.md 00
      And lane B, pulled before lane A pushed, appended a different line
      When lane B's run completes
      Then the board's STATE.md holds both lines

    @executable
    Scenario: E18 · The same paragraph rewritten on both sides stops the item and keeps both texts
      Given a teammate and refine both rewrote the user story paragraph of STORY.md 00/03
      When the refine's run completes
      Then STORY.md 00/03 is not written to the board
      And story 00/03 latches work-board-document-conflict naming STORY.md
      And STORY.md keeps refine's text and STORY.md.board holds the teammate's
      And the other documents the run changed are pushed

    @executable
    Scenario: E19 · Resync pushes the operator's settled text and clears the conflict
      Given story 00/03 holds the document conflict from E18
      And the operator edited STORY.md 00/03 to the text they want
      When "aof work board resync 00/03" runs
      Then the board's description holds the operator's text
      And the conflict clears and STORY.md.board is removed

    @executable
    Scenario: A teammate's edit found just before the write is merged again, not overwritten
      Given a compare board on which a teammate edits STORY.md 00/03 after AOF's merge and before its write
      When the push reads the document again before writing
      Then it merges once more, and the board holds both the teammate's edit and AOF's change
